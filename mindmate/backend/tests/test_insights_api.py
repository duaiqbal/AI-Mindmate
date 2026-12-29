"""Phase C task 9.6: the insight API (Requirement 11).

``GET /v1/insights`` lists the insights currently offered from the user's
stored evidence, each with the user's own words (day and a short snippet).
``POST /v1/insights/{key}/correction`` stores "that's not right"; the insight
then disappears from the list and from /v1/chat. Both routes sit behind the
consent gate and only ever see the caller's rows.

Doubles: a classifier stub with a fixed calibrated distribution (the shared one
has no model in tests), a scripted provider behind the real ``LlmGateway``, and
the in-memory repository (``consented_dev_user``). The auth tests use a client
with real token verification against the mock JWKS of ``test_auth_jwt``. One
test runs the isolation scenario on ``PostgresRepository`` under RLS. No real
model, no real LLM.
"""

from __future__ import annotations

import logging
import re
import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.api import deps
from app.api.chat import get_gateway
from app.api.deps import CONSENT_TYPE, get_current_user_id, get_repository
from app.auth import DEV_USER_ID
from app.db.postgres import PostgresRepository
from app.db.repository import InMemoryRepository
from app.emotion.classifier import EmotionPrediction, get_classifier
from app.llm.gateway import GatewayConfig, LlmGateway
from app.main import create_app
from app.reasoning import load_policy
from app.reasoning.evidence import TopicCues
from tests.test_auth_jwt import EC_JWK, RSA_JWK, Jwks, bearer, token
from tests.test_auth_jwt import make_client as make_jwt_client

SAD = {"joy": 0.02, "sadness": 0.9, "fear_anxiety": 0.03, "anger": 0.02, "neutral": 0.03}
JOY = {"joy": 0.9, "sadness": 0.02, "fear_anxiety": 0.02, "anger": 0.02, "neutral": 0.04}

STUDY_TEXT = "My exams went badly again"
# Ends with a question and uses a match term of the presented alternatives.
GROUNDED = (
    "Studies have come up a few times lately. Maybe it is more about how much "
    "is due at once. Does that fit, or am I off?"
)

# Three sad study days over 14 days, and six calm days without the topic: with
# the shipped policy that surfaces "study:sadness" without any current message.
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

URL = "/v1/insights/study:sadness/correction"
DIFFICULT = ("sadness", "fear_anxiety", "anger")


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


def seed_history(repo, user_id):
    """Store the history above as messages plus evidence items.

    Returns (message id, day) of the three study messages, oldest first.
    """
    today = datetime.now(UTC).date()
    version = TopicCues.load().version
    conversation = repo.get_or_create_conversation(user_id, None)

    def store(days_ago: int, text: str, topics: list[str], probs: dict):
        msg = repo.add_message(user_id, conversation, "user", text, "en")
        day = today - timedelta(days=days_ago)
        repo.add_evidence(
            user_id, msg["id"], day=day, language="en", topics=topics,
            emotion_probs=probs, topic_cues_version=version, model_version="stub-model",
        )
        return msg["id"], day

    study = [store(d, t, ["study"], SAD) for d, t in zip(STUDY_DAYS, STUDY_NOTES, strict=True)]
    for d, t in zip(CALM_DAYS, CALM_NOTES, strict=True):
        store(d, t, [], JOY)
    return study


def expected_evidence(study) -> list[dict]:
    return [
        {"day": day.isoformat(), "snippet": note}
        for (_, day), note in zip(study, STUDY_NOTES, strict=True)
    ]


def keys_of(response) -> list[str]:
    assert response.status_code == 200
    return [i["key"] for i in response.json()["insights"]]


def chat_client() -> TestClient:
    """The app with a stub classifier and a gateway whose reply passes the validator."""
    gateway = LlmGateway(GatewayConfig(model_name="fake"), lambda model, prompt: GROUNDED)
    app = create_app()
    app.dependency_overrides[get_classifier] = lambda: ProbClassifier(SAD)
    app.dependency_overrides[get_gateway] = lambda: gateway
    return TestClient(app)


@pytest.fixture
def jwt_client(monkeypatch):
    """(client, repo): real token verification against a mock JWKS, a fresh in-memory repo.

    Dev mode is off, so a request without a valid token is a 401.
    """
    repo = InMemoryRepository()
    monkeypatch.setattr(deps, "_default_repo", repo)
    return make_jwt_client(monkeypatch, Jwks([EC_JWK, RSA_JWK])), repo


# --- GET /v1/insights -------------------------------------------------------------


def test_get_lists_the_pattern_with_the_users_own_words(consented_dev_user):
    study = seed_history(consented_dev_user, DEV_USER_ID)

    r = TestClient(create_app()).get("/v1/insights")

    assert r.status_code == 200
    body = r.json()
    assert set(body) == {"insights", "policy_version"}
    policy = load_policy()
    assert body["policy_version"] == policy.version
    (item,) = body["insights"]
    assert set(item) == {"key", "topic", "emotion", "question", "pi", "n_topic_days", "evidence"}
    assert (item["key"], item["topic"], item["emotion"]) == ("study:sadness", "study", "sadness")
    # A hedged question that says two things came up together and names no cause.
    assert item["question"].endswith("?") and "or am I off" in item["question"]
    assert "because" not in item["question"].lower()
    # Both Pi values reached the threshold, which is never below pi_0.
    assert set(item["pi"]) == {"primary", "jeffreys"}
    assert policy.pi_0 <= item["pi"]["primary"] <= 1.0
    assert policy.pi_0 <= item["pi"]["jeffreys"] <= 1.0
    assert item["n_topic_days"] == 3
    # The user's own words, oldest first, each with its day.
    assert item["evidence"] == expected_evidence(study)
    assert all(set(e) == {"day", "snippet"} for e in item["evidence"])


def test_get_for_a_user_without_history_is_empty(consented_dev_user):
    r = TestClient(create_app()).get("/v1/insights")

    assert r.status_code == 200
    assert r.json() == {"insights": [], "policy_version": load_policy().version}


def test_snippets_are_looked_up_by_message_id_only(consented_dev_user, monkeypatch):
    # Insight evidence ids are evidence-item ids, not message ids. Postgres drops an
    # id that is not a uuid silently, so only message ids may reach the repository.
    repo = consented_dev_user
    study = seed_history(repo, DEV_USER_ID)
    evidence_ids = {row["id"] for row in repo.list_evidence(DEV_USER_ID)}
    asked: list[list[str]] = []
    real = repo.list_message_snippets

    def spy(user_id, message_ids):
        asked.append(list(message_ids))
        return real(user_id, message_ids)

    monkeypatch.setattr(repo, "list_message_snippets", spy)

    assert keys_of(TestClient(create_app()).get("/v1/insights")) == ["study:sadness"]

    (ids,) = asked
    assert sorted(ids) == sorted(message_id for message_id, _ in study)
    assert not evidence_ids & set(ids)


@pytest.mark.parametrize(
    "method", ["list_evidence", "list_insight_corrections", "list_message_snippets"]
)
def test_loading_failure_returns_an_empty_list(consented_dev_user, monkeypatch, caplog, method):
    repo = consented_dev_user
    seed_history(repo, DEV_USER_ID)
    client = TestClient(create_app())
    # Without the failure the insight is listed; otherwise this would pass for the wrong reason.
    assert keys_of(client.get("/v1/insights")) == ["study:sadness"]

    def boom(*args, **kwargs):
        raise RuntimeError("db down: secret-detail")

    monkeypatch.setattr(repo, method, boom)

    with caplog.at_level(logging.WARNING):
        r = client.get("/v1/insights")

    # Corrections unknown means no insights, not insights that ignore them; and an
    # insight is never listed without the words behind it.
    assert r.status_code == 200 and r.json()["insights"] == []
    assert any("RuntimeError" in rec.getMessage() for rec in caplog.records)
    assert "secret-detail" not in caplog.text  # class name only
    assert not any(note in caplog.text for note in STUDY_NOTES)


@pytest.mark.parametrize(
    ("module", "policy_version"),
    [("app.reasoning.policy", "unavailable"), ("app.reasoning.engine", None)],
)
def test_unavailable_config_returns_an_empty_list(
    consented_dev_user, monkeypatch, tmp_path, module, policy_version
):
    seed_history(consented_dev_user, DEV_USER_ID)
    client = TestClient(create_app())
    assert keys_of(client.get("/v1/insights")) == ["study:sadness"]  # the control

    # An empty config directory: the policy file, or the thresholds, cannot be read.
    monkeypatch.setattr(f"{module}._CONFIG_DIR", tmp_path)

    r = client.get("/v1/insights")

    assert r.status_code == 200
    assert r.json() == {
        "insights": [],
        "policy_version": policy_version or load_policy().version,
    }


# --- POST /v1/insights/{key}/correction ---------------------------------------------


def test_correction_suppresses_the_insight_in_the_list_and_in_chat(consented_dev_user):
    repo = consented_dev_user
    seed_history(repo, DEV_USER_ID)
    client = chat_client()
    # Before the correction the list and the chat both offer it, and a correction of
    # another key changes nothing; otherwise the checks below pass for the wrong reason.
    assert client.post("/v1/insights/work:anger/correction").status_code == 200
    assert keys_of(client.get("/v1/insights")) == ["study:sadness"]
    before = client.post("/v1/chat", json={"message": STUDY_TEXT})
    assert keys_of(before) == ["study:sadness"]

    r = client.post(URL)

    assert r.status_code == 200 and r.json() == {"key": "study:sadness", "status": "rejected"}
    assert keys_of(client.get("/v1/insights")) == []
    after = client.post("/v1/chat", json={"message": STUDY_TEXT})
    assert keys_of(after) == []
    rejected = {c["insight_key"] for c in repo.list_insight_corrections(DEV_USER_ID)}
    assert rejected == {"study:sadness", "work:anger"}


def test_repeating_a_correction_keeps_one_row(consented_dev_user):
    client = TestClient(create_app())

    for _ in range(3):
        r = client.post(URL)
        assert r.status_code == 200 and r.json() == {"key": "study:sadness", "status": "rejected"}

    rows = consented_dev_user.list_insight_corrections(DEV_USER_ID)
    assert [(c["insight_key"], c["status"]) for c in rows] == [("study:sadness", "rejected")]


@pytest.mark.parametrize("kwargs", [{}, {"json": {}}, {"json": {"status": "rejected"}}])
def test_no_reason_is_required(consented_dev_user, kwargs):
    # No body at all, an empty object and an explicit status are all accepted.
    r = TestClient(create_app()).post(URL, **kwargs)

    assert r.status_code == 200
    assert r.json() == {"key": "study:sadness", "status": "rejected"}


def test_only_the_rejected_status_is_accepted(consented_dev_user):
    r = TestClient(create_app()).post(URL, json={"status": "accepted"})

    assert r.status_code == 422
    assert consented_dev_user.list_insight_corrections(DEV_USER_ID) == []


@pytest.mark.parametrize(
    "key",
    [
        "unknown:sadness",  # topic that is not configured
        "study:joy",  # emotion that is not a difficult one
        "study:neutral",
        "study:happiness",  # emotion that is not configured at all
        "study",  # no emotion part
        "study:",  # empty emotion
        ":sadness",  # empty topic
        "study:sadness:extra",  # too many parts
        "Study:Sadness",  # case matters
        "study sadness",
        "study:sadness%0A",  # a valid key followed by a newline
        "x" * 300 + ":sadness",
    ],
)
def test_unknown_or_malformed_key_is_422(consented_dev_user, key):
    r = TestClient(create_app()).post(f"/v1/insights/{key}/correction")

    assert r.status_code == 422
    assert r.json() == {"detail": "unknown_insight_key"}  # the key is not echoed back
    assert consented_dev_user.list_insight_corrections(DEV_USER_ID) == []


def test_every_configured_key_is_accepted_and_fits_the_stored_key_format(consented_dev_user):
    topics = TopicCues.load().topic_keys
    assert topics  # the shipped topic cues load
    keys = [f"{topic}:{emotion}" for topic in topics for emotion in DIFFICULT]
    client = TestClient(create_app())

    for key in keys:
        # Same pattern as the insight_corrections.insight_key check in the migration.
        assert re.fullmatch(r"[a-z_]+:[a-z_]+", key), key
        assert client.post(f"/v1/insights/{key}/correction").status_code == 200, key

    stored = consented_dev_user.list_insight_corrections(DEV_USER_ID)
    assert sorted(c["insight_key"] for c in stored) == sorted(keys)


# --- auth, consent and isolation ----------------------------------------------------


def test_401_without_a_valid_token_when_dev_mode_is_off(jwt_client):
    client, _ = jwt_client

    for r in (client.get("/v1/insights"), client.post(URL)):
        assert r.status_code == 401
        assert r.json()["detail"] == "missing_token"
        assert r.headers["WWW-Authenticate"] == "Bearer"
    for r in (
        client.get("/v1/insights", headers=bearer("garbage")),
        client.post(URL, headers=bearer("garbage")),
    ):
        assert r.status_code == 401 and r.json()["detail"] == "invalid_token"


def test_403_without_consent(jwt_client):
    client, repo = jwt_client
    user = str(uuid.uuid4())
    headers = bearer(token(sub=user))

    for r in (client.get("/v1/insights", headers=headers), client.post(URL, headers=headers)):
        assert r.status_code == 403
        assert r.json() == {"detail": "consent_required"}
    assert repo.list_insight_corrections(user) == []


def test_a_second_user_sees_nothing_and_cannot_correct_the_first_users_insights(jwt_client):
    client, repo = jwt_client
    a, b = str(uuid.uuid4()), str(uuid.uuid4())
    for user in (a, b):
        repo.add_consent(user, CONSENT_TYPE)
    study = seed_history(repo, a)
    head_a, head_b = bearer(token(sub=a)), bearer(token(sub=b))

    seen_by_a = client.get("/v1/insights", headers=head_a)
    assert keys_of(seen_by_a) == ["study:sadness"]
    assert seen_by_a.json()["insights"][0]["evidence"] == expected_evidence(study)
    seen_by_b = client.get("/v1/insights", headers=head_b)
    assert keys_of(seen_by_b) == []
    assert not any(note in seen_by_b.text for note in STUDY_NOTES)

    # B rejects the same key: it is stored for B only and leaves A's insight alone.
    assert client.post(URL, headers=head_b).status_code == 200
    assert [c["insight_key"] for c in repo.list_insight_corrections(b)] == ["study:sadness"]
    assert repo.list_insight_corrections(a) == []
    assert keys_of(client.get("/v1/insights", headers=head_a)) == ["study:sadness"]


def test_postgres_isolation_under_rls(pg_dsn, make_user):
    repo = PostgresRepository(pg_dsn)
    a, b = str(make_user()), str(make_user())
    for user in (a, b):
        repo.add_consent(user, CONSENT_TYPE)
    study = seed_history(repo, a)  # real message uuids
    acting = {"user": a}
    app = create_app()
    app.dependency_overrides[get_repository] = lambda: repo
    app.dependency_overrides[get_current_user_id] = lambda: acting["user"]
    client = TestClient(app)

    # A sees the insight, with snippets read back by uuid under RLS.
    seen_by_a = client.get("/v1/insights")
    assert keys_of(seen_by_a) == ["study:sadness"]
    assert seen_by_a.json()["insights"][0]["evidence"] == expected_evidence(study)

    # B sees nothing of A's, and B's rejection of the same key is B's own row.
    acting["user"] = b
    seen_by_b = client.get("/v1/insights")
    assert keys_of(seen_by_b) == []
    assert not any(note in seen_by_b.text for note in STUDY_NOTES)
    assert client.post(URL).status_code == 200
    assert [c["insight_key"] for c in repo.list_insight_corrections(b)] == ["study:sadness"]
    assert repo.list_insight_corrections(a) == []
    data_b = repo.export_all(b)
    assert data_b["evidence_items"] == [] and data_b["messages"] == []

    # A still sees the insight; A's own correction, repeated, keeps one row and applies.
    acting["user"] = a
    assert keys_of(client.get("/v1/insights")) == ["study:sadness"]
    for _ in range(2):
        assert client.post(URL).status_code == 200
    assert [c["insight_key"] for c in repo.list_insight_corrections(a)] == ["study:sadness"]
    assert keys_of(client.get("/v1/insights")) == []
