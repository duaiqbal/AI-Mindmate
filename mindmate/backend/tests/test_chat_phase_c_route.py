"""Phase C task 9.5: the chat route loads stored evidence, corrections and mood
points, passes them to ``respond``, and stores the evidence item and the
reasoning trace with the analysis (Requirements 12.1, 12.4, 12.6, 1.1, 1.3, 10.2).

Doubles: a classifier stub with a fixed calibrated distribution (the shared one
has no model in tests), a scripted provider behind the real ``LlmGateway`` and
the in-memory repository (``consented_dev_user``). One test runs the same
scenario on ``PostgresRepository``, where ids are real uuids and an id that is
not a uuid is dropped silently. No real model, no real LLM. The crisis phrase
is a test fixture, not lexicon content.
"""

from __future__ import annotations

import json
import logging
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

import app.api.chat as chat_mod
from app.api.chat import get_gateway
from app.api.deps import CONSENT_TYPE, get_current_user_id, get_repository
from app.auth import DEV_USER_ID
from app.chat import respond
from app.chat.orchestrator import CURRENT_MESSAGE_ID
from app.db.postgres import PostgresRepository
from app.emotion.classifier import EmotionPrediction, get_classifier
from app.language.normalizer import normalize
from app.llm.gateway import GatewayConfig, LlmGateway
from app.longitudinal.patterns import Turn
from app.main import create_app
from app.reasoning.evidence import TopicCues
from app.safety.models import CrisisLexiconEntry

SAD = {"joy": 0.02, "sadness": 0.9, "fear_anxiety": 0.03, "anger": 0.02, "neutral": 0.03}
JOY = {"joy": 0.9, "sadness": 0.02, "fear_anxiety": 0.02, "anger": 0.02, "neutral": 0.04}

STUDY_TEXT = "My exams went badly again"
# Ends with a question and uses a match term of the presented alternatives.
GROUNDED = (
    "Studies have come up a few times lately. Maybe it is more about how much "
    "is due at once. Does that fit, or am I off?"
)

# Three sad study days over 20 days, then six calm days without the topic.
STUDY_DAYS = (20, 13, 6)
STUDY_NOTES = (
    "The thesis review went badly and I felt it all week",
    "Another test did not go well today",
    "I could not focus on revising for my exams",
)
CALM_DAYS = (19, 18, 17, 16, 15, 12)
CALM_NOTES = (
    "A quiet walk helped a bit",
    "Cooked dinner with a neighbour",
    "Watched a film and laughed",
    "The garden looked nice this morning",
    "A slow Sunday, nothing needed doing",
    "Called an old schoolmate",
)

# Two earlier turns that the legacy detector would turn into "study:sadness".
LEGACY_TURNS = [
    {"role": "user", "text": "My exams went badly last week", "emotion": "sadness"},
    {"role": "user", "text": "Another exam, another bad day", "emotion": "sadness"},
]


class ProbClassifier:
    """Stands in for the emotion model: a fixed calibrated distribution."""

    def __init__(self, scores: dict[str, float]):
        label = max(scores, key=scores.__getitem__)
        self._p = EmotionPrediction(
            label=label, confidence=scores[label], scores=dict(scores),
            model_version="stub-model",
        )

    def predict(self, text: str, *, language: str = "en") -> EmotionPrediction:
        return self._p


def make_client(scores=SAD, *replies: str, repo=None, user_id=None):
    """(client, prompts): a stub classifier and a scripted gateway.

    Without replies there is no gateway (safe template). With ``repo`` the
    client acts as ``user_id`` on that repository; without it the consented
    dev user of ``consented_dev_user`` is used.
    """
    prompts: list[str] = []

    def provider(model: str, prompt: str) -> str:
        prompts.append(prompt)
        return replies[min(len(prompts), len(replies)) - 1]

    gateway = LlmGateway(GatewayConfig(model_name="fake"), provider) if replies else None
    app = create_app()
    app.dependency_overrides[get_classifier] = lambda: ProbClassifier(scores)
    app.dependency_overrides[get_gateway] = lambda: gateway
    if repo is not None:
        app.dependency_overrides[get_repository] = lambda: repo
        app.dependency_overrides[get_current_user_id] = lambda: user_id
    return TestClient(app), prompts


def seed_history(repo, user_id):
    """Store the history above as messages plus evidence items.

    Returns (texts, message ids) of the three study messages, oldest first.
    """
    today = datetime.now(UTC).date()
    version = TopicCues.load().version
    conversation = repo.get_or_create_conversation(user_id, None)

    def store(days_ago: int, text: str, topics: list[str], probs: dict) -> str:
        msg = repo.add_message(user_id, conversation, "user", text, "en")
        repo.add_evidence(
            user_id, msg["id"], day=today - timedelta(days=days_ago), language="en",
            topics=topics, emotion_probs=probs, topic_cues_version=version,
            model_version="stub-model",
        )
        return msg["id"]

    study_ids = [store(d, t, ["study"], SAD) for d, t in zip(STUDY_DAYS, STUDY_NOTES, strict=True)]
    for d, t in zip(CALM_DAYS, CALM_NOTES, strict=True):
        store(d, t, [], JOY)
    return list(STUDY_NOTES), study_ids


@pytest.fixture
def respond_calls(monkeypatch):
    """Keyword arguments of every ``respond`` call the route makes (calls through)."""
    calls: list[dict] = []
    real = chat_mod.respond

    def spy(*args, **kwargs):
        calls.append(kwargs)
        return real(*args, **kwargs)

    monkeypatch.setattr(chat_mod, "respond", spy)
    return calls


def _user_message(data: dict, text: str) -> dict:
    return next(m for m in data["messages"] if m["role"] == "user" and m["content"] == text)


# --- a pattern is offered, with the user's own words ------------------------------


def test_pattern_is_offered_with_evidence_snippets(consented_dev_user):
    repo = consented_dev_user
    texts, _ = seed_history(repo, DEV_USER_ID)
    client, prompts = make_client(SAD, GROUNDED)

    r = client.post("/v1/chat", json={"message": STUDY_TEXT})

    assert r.status_code == 200
    body = r.json()
    assert body["strategy"] == "reflect" and body["used_fallback"] is False
    assert len(prompts) == 1
    (insight,) = body["insights"]
    assert insight["key"] == "study:sadness"
    assert insight["question"].endswith("?")
    # Oldest first: the three stored messages, then the one being answered.
    assert insight["evidence"] == [*texts, STUDY_TEXT]


def test_snippets_are_looked_up_by_message_id_only(consented_dev_user, monkeypatch):
    # Insight evidence ids are evidence-item ids plus the literal "current":
    # neither is a message id, and Postgres drops a non-uuid id silently.
    repo = consented_dev_user
    _, study_ids = seed_history(repo, DEV_USER_ID)
    asked: list[list[str]] = []
    real = repo.list_message_snippets

    def spy(user_id, message_ids):
        asked.append(list(message_ids))
        return real(user_id, message_ids)

    monkeypatch.setattr(repo, "list_message_snippets", spy)
    client, _ = make_client(SAD, GROUNDED)

    body = client.post("/v1/chat", json={"message": STUDY_TEXT}).json()

    assert [i["key"] for i in body["insights"]] == ["study:sadness"]
    (ids,) = asked
    assert sorted(ids) == sorted(study_ids)
    assert CURRENT_MESSAGE_ID not in ids


def test_snippet_lookup_failure_keeps_the_insight_and_the_request(consented_dev_user, monkeypatch):
    repo = consented_dev_user
    seed_history(repo, DEV_USER_ID)

    def boom(user_id, message_ids):
        raise RuntimeError("snippets down")

    monkeypatch.setattr(repo, "list_message_snippets", boom)
    client, _ = make_client(SAD, GROUNDED)

    r = client.post("/v1/chat", json={"message": STUDY_TEXT})

    assert r.status_code == 200
    (insight,) = r.json()["insights"]
    assert insight["key"] == "study:sadness"
    assert insight["evidence"] == [STUDY_TEXT]  # only the words in the request remain


def test_evidence_window_is_the_last_90_days_and_2000_rows(consented_dev_user, monkeypatch):
    repo = consented_dev_user
    seen: dict = {}
    real = repo.list_evidence

    def spy(user_id, since=None, limit=2000):
        seen.update(since=since, limit=limit)
        return real(user_id, since=since, limit=limit)

    monkeypatch.setattr(repo, "list_evidence", spy)
    client, _ = make_client(SAD)

    before = datetime.now(UTC).date()
    assert client.post("/v1/chat", json={"message": STUDY_TEXT}).status_code == 200
    after = datetime.now(UTC).date()

    assert seen["limit"] == 2000
    assert seen["since"] in {before - timedelta(days=90), after - timedelta(days=90)}


# --- corrections --------------------------------------------------------------------


def test_stored_correction_suppresses_the_pattern(consented_dev_user):
    repo = consented_dev_user
    seed_history(repo, DEV_USER_ID)
    client, _ = make_client(SAD, GROUNDED)

    first = client.post("/v1/chat", json={"message": STUDY_TEXT}).json()
    assert [i["key"] for i in first["insights"]] == ["study:sadness"]

    repo.upsert_insight_correction(DEV_USER_ID, "study:sadness", "rejected")
    second = client.post("/v1/chat", json={"message": STUDY_TEXT}).json()

    assert second["insights"] == []


def test_client_dismissed_insights_still_suppress_the_pattern(consented_dev_user):
    seed_history(consented_dev_user, DEV_USER_ID)
    client, _ = make_client(SAD, GROUNDED)

    body = client.post(
        "/v1/chat", json={"message": STUDY_TEXT, "dismissed_insights": ["study:sadness"]}
    ).json()

    assert body["insights"] == []


def test_stored_corrections_and_client_dismissals_are_merged(consented_dev_user, respond_calls):
    consented_dev_user.upsert_insight_correction(DEV_USER_ID, "study:sadness", "rejected")
    client, _ = make_client(SAD)

    client.post(
        "/v1/chat",
        json={"message": "hello there", "dismissed_insights": ["money:fear_anxiety"]},
    )

    assert respond_calls[0]["rejected_keys"] == {"study:sadness", "money:fear_anxiety"}


# --- loading fails: answer without insights (Requirement 12.6) -----------------------


@pytest.mark.parametrize(
    "method", ["list_evidence", "list_insight_corrections", "list_moods"]
)
def test_loading_failure_still_answers_without_insights(
    consented_dev_user, monkeypatch, caplog, method
):
    repo = consented_dev_user
    # Inputs for which the legacy detector offers an insight; without it the
    # assertion below would pass for the wrong reason.
    turns = [Turn(t["text"], t["emotion"], "en") for t in LEGACY_TURNS]
    legacy = respond(STUDY_TEXT, classifier=ProbClassifier(SAD), history=turns)
    assert [i.key for i in legacy.insights] == ["study:sadness"]

    def boom(*args, **kwargs):
        raise RuntimeError("db down")

    monkeypatch.setattr(repo, method, boom)
    client, _ = make_client(SAD, "That sounds discouraging. What part of it went worst?")

    with caplog.at_level(logging.WARNING, logger="app.api.chat"):
        r = client.post("/v1/chat", json={"message": STUDY_TEXT, "history": LEGACY_TURNS})

    assert r.status_code == 200
    body = r.json()
    assert body["reply"] and body["insights"] == []
    assert any("RuntimeError" in rec.getMessage() for rec in caplog.records)
    assert STUDY_TEXT not in caplog.text  # class name only, never message content
    # The turn is still stored; it ran on the Phase B path, so no trace.
    data = repo.export_all(DEV_USER_ID)
    (analysis,) = data["analyses"]
    assert analysis["strategy"] == body["strategy"]
    assert analysis["reasoning_trace"] is None
    assert data["evidence_items"] == []


def test_evidence_write_failure_does_not_fail_the_request(consented_dev_user, monkeypatch, caplog):
    repo = consented_dev_user

    def boom(*args, **kwargs):
        raise RuntimeError("evidence table missing")

    monkeypatch.setattr(repo, "add_evidence", boom)
    client, _ = make_client(SAD)

    with caplog.at_level(logging.WARNING, logger="app.api.chat"):
        r = client.post("/v1/chat", json={"message": STUDY_TEXT})

    assert r.status_code == 200 and r.json()["reply"]
    assert STUDY_TEXT not in caplog.text
    data = repo.export_all(DEV_USER_ID)
    assert data["evidence_items"] == []
    (analysis,) = data["analyses"]  # reply and analysis are still stored
    assert analysis["reasoning_trace"]["pipeline"] == "phase_c"
    assert [m["role"] for m in data["messages"]] == ["user", "assistant"]


# --- storage ------------------------------------------------------------------------


def test_trace_is_stored_on_the_analysis(consented_dev_user):
    repo = consented_dev_user
    texts, _ = seed_history(repo, DEV_USER_ID)
    client, _ = make_client(SAD, GROUNDED)
    client.post("/v1/chat", json={"message": STUDY_TEXT})

    data = repo.export_all(DEV_USER_ID)
    message = _user_message(data, STUDY_TEXT)
    (analysis,) = [a for a in data["analyses"] if a["message_id"] == message["id"]]
    trace = analysis["reasoning_trace"]
    assert trace["pipeline"] == "phase_c"
    assert trace["rule_id"] == "confident_distress_reflects" and trace["strategy"] == "reflect"
    assert trace["emotion_probs"] == SAD
    assert [p["key"] for p in trace["patterns"]] == ["study:sadness"]
    assert trace["patterns"][0]["surfaced"] is True
    for name in ("topic_cues", "pattern_policy", "concerns", "rule_table", "validator"):
        assert trace["versions"][name] not in ("", "unavailable"), name
    # The placeholder for this message is replaced by its stored evidence item.
    item = next(e for e in data["evidence_items"] if e["message_id"] == message["id"])
    assert item["id"] in trace["evidence_ids"]
    assert CURRENT_MESSAGE_ID not in trace["evidence_ids"]
    assert len(trace["evidence_ids"]) == 4  # three stored study days + this message
    # No message text in the trace or in the evidence item.
    blob = json.dumps([trace, item], default=str)
    assert STUDY_TEXT not in blob and not any(t in blob for t in texts)


def test_first_message_of_a_new_user_takes_the_phase_c_path(consented_dev_user, respond_calls):
    # No stored evidence yet: the empty list must still select Phase C (None
    # would select Phase B, store no evidence, and the history would never start).
    repo = consented_dev_user
    client, _ = make_client(SAD)

    before = datetime.now(UTC).date()
    first = client.post("/v1/chat", json={"message": STUDY_TEXT})
    after = datetime.now(UTC).date()

    assert first.status_code == 200 and first.json()["insights"] == []
    assert respond_calls[0]["evidence_history"] == []
    data = repo.export_all(DEV_USER_ID)
    (item,) = data["evidence_items"]
    assert item["message_id"] == _user_message(data, STUDY_TEXT)["id"]
    assert item["topics"] == ["study"] and item["emotion_probs"] == SAD
    assert item["language"] == "en" and item["day"] in {before, after}
    (analysis,) = data["analyses"]
    assert analysis["reasoning_trace"]["pipeline"] == "phase_c"
    assert STUDY_TEXT not in json.dumps([item, analysis["reasoning_trace"]], default=str)

    # The next message sees the first one's evidence.
    client.post("/v1/chat", json={"message": "Rent is due and money is tight"})
    assert len(respond_calls[1]["evidence_history"]) == 1


def test_crisis_message_stores_no_evidence_item(consented_dev_user, monkeypatch):
    entry = CrisisLexiconEntry(
        phrase=normalize("zz-test-crisis-phrase"), language="en", severity="high"
    )
    monkeypatch.setattr(
        "app.safety.detector.load_crisis_lexicon", lambda: ([entry], "test-fixture-lexicon-v1")
    )
    repo = consented_dev_user
    seed_history(repo, DEV_USER_ID)
    stored_before = len(repo.export_all(DEV_USER_ID)["evidence_items"])
    client, prompts = make_client(SAD, GROUNDED)

    r = client.post("/v1/chat", json={"message": "zz-test-crisis-phrase"})

    body = r.json()
    assert r.status_code == 200 and body["is_crisis"] is True and body["insights"] == []
    assert prompts == []  # the LLM was never called
    data = repo.export_all(DEV_USER_ID)
    assert len(data["evidence_items"]) == stored_before
    message = _user_message(data, "zz-test-crisis-phrase")
    assert all(e["message_id"] != message["id"] for e in data["evidence_items"])
    (analysis,) = [a for a in data["analyses"] if a["message_id"] == message["id"]]
    assert analysis["strategy"] == "crisis_response" and analysis["reasoning_trace"] is None


def test_mood_points_feed_the_stored_trend(consented_dev_user):
    repo = consented_dev_user
    now = datetime.now(UTC)
    # Eight daily logs that never fall: Mann-Kendall S = 25, p about 0.002.
    for days_ago, mood in zip(range(7, -1, -1), (1, 1, 2, 2, 3, 3, 4, 5), strict=True):
        repo._moods[DEV_USER_ID].append(
            {"id": f"mood-{days_ago}", "mood": mood, "note": None,
             "created_at": now - timedelta(days=days_ago)}
        )
    client, _ = make_client(SAD)

    assert client.post("/v1/chat", json={"message": STUDY_TEXT}).status_code == 200

    (analysis,) = repo.export_all(DEV_USER_ID)["analyses"]
    trend = analysis["reasoning_trace"]["trend"]
    assert trend["label"] == "rising" and trend["n"] == 8


# --- the same flow on Postgres ------------------------------------------------------


def test_postgres_pattern_snippets_evidence_and_trace(pg_dsn, make_user):
    repo = PostgresRepository(pg_dsn)
    user = str(make_user())
    repo.add_consent(user, CONSENT_TYPE)
    texts, _ = seed_history(repo, user)
    client, _ = make_client(SAD, GROUNDED, repo=repo, user_id=user)

    r = client.post("/v1/chat", json={"message": STUDY_TEXT})

    assert r.status_code == 200
    (insight,) = r.json()["insights"]
    assert insight["key"] == "study:sadness"
    assert insight["evidence"] == [*texts, STUDY_TEXT]
    data = repo.export_all(user)
    message = _user_message(data, STUDY_TEXT)
    item = next(e for e in data["evidence_items"] if e["message_id"] == message["id"])
    assert item["topics"] == ["study"] and item["emotion_probs"] == SAD
    (analysis,) = [a for a in data["analyses"] if a["message_id"] == message["id"]]
    trace = analysis["reasoning_trace"]
    assert trace["pipeline"] == "phase_c"
    assert item["id"] in trace["evidence_ids"]
    assert CURRENT_MESSAGE_ID not in trace["evidence_ids"]
