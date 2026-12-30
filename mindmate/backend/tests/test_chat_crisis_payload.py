"""Chat route crisis payload (frontend-experience Requirement 13).

The crisis path is triggered only through a test-only lexicon whose single entry
is an artificial token. Resource rows are fake and undialable. No real LLM.
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.api.chat import get_gateway
from app.api.deps import get_repository
from app.language.normalizer import normalize
from app.llm.gateway import GatewayConfig, LlmGateway
from app.main import create_app
from app.safety.detector import build_fixed_response, fixed_response_prefix
from app.safety.models import CrisisLexiconEntry, CrisisResource

TOKEN = "zzfixture-crisis-token"
COLUMNS = {"id", "name", "phone", "url", "notes", "country_code", "language"}


def _row(rid: str, name: str, active: bool) -> dict:
    return {
        "id": rid,
        "name": name,
        "phone": None,
        "url": "https://example.invalid/x",
        "notes": "placeholder notes text",
        "country_code": "XX",
        "language": "en",
        "is_active": active,
    }


@pytest.fixture
def lexicon(monkeypatch):
    entry = CrisisLexiconEntry(phrase=normalize(TOKEN), language="en", severity="high")
    monkeypatch.setattr(
        "app.safety.detector.load_crisis_lexicon", lambda: ([entry], "test-fixture-lexicon-v1")
    )


@pytest.fixture
def seeded(consented_dev_user):
    repo = consented_dev_user
    repo.add_crisis_resource(_row("r1", "PLACEHOLDER resource A", True))
    repo.add_crisis_resource(_row("r2", "PLACEHOLDER resource B", True))
    repo.add_crisis_resource(_row("r3", "PLACEHOLDER inactive", False))
    return repo


class Calls:
    def __init__(self) -> None:
        self.n = 0

    def __call__(self, model: str, prompt: str) -> str:
        self.n += 1
        return "That sounds like a long day. What part of it stayed with you?"


def _client(repo, calls: Calls) -> TestClient:
    app = create_app()
    gw = LlmGateway(GatewayConfig(model_name="fake"), calls)
    app.dependency_overrides[get_gateway] = lambda: gw
    app.dependency_overrides[get_repository] = lambda: repo
    return TestClient(app)


def test_crisis_reply_carries_active_resources_and_payload(lexicon, seeded):
    calls = Calls()
    body = _client(seeded, calls).post("/v1/chat", json={"message": TOKEN}).json()

    assert body["is_crisis"] is True
    assert calls.n == 0  # the LLM is never called on the crisis path
    assert "PLACEHOLDER resource A" in body["reply"]
    assert "PLACEHOLDER resource B" in body["reply"]
    assert "PLACEHOLDER inactive" not in body["reply"]

    crisis = body["crisis"]
    assert set(crisis) == {"message", "resources"}
    assert crisis["message"] == fixed_response_prefix(body["language"])
    assert "PLACEHOLDER" not in crisis["message"]
    assert [r["id"] for r in crisis["resources"]] == ["r1", "r2"]
    assert all(set(r) == COLUMNS for r in crisis["resources"])
    assert crisis["resources"][0]["url"] == "https://example.invalid/x"

    expected = build_fixed_response(
        [CrisisResource(name=r["name"], url=r["url"]) for r in crisis["resources"]],
        body["language"],
    )
    assert body["reply"] == expected


def test_non_crisis_reply_has_no_crisis_payload(lexicon, seeded):
    calls = Calls()
    body = _client(seeded, calls).post("/v1/chat", json={"message": "hi there"}).json()
    assert body["is_crisis"] is False
    assert body.get("crisis") is None


def test_empty_table_gives_prefix_only(lexicon, consented_dev_user):
    calls = Calls()
    body = _client(consented_dev_user, calls).post("/v1/chat", json={"message": TOKEN}).json()
    assert body["is_crisis"] is True
    assert body["reply"] == fixed_response_prefix(body["language"])
    assert body["crisis"]["resources"] == []
    assert calls.n == 0


def test_resource_loading_failure_still_returns_fixed_reply(
    lexicon, consented_dev_user, monkeypatch
):
    def boom():
        raise RuntimeError("db down")

    monkeypatch.setattr(consented_dev_user, "list_active_resources", boom)
    calls = Calls()
    r = _client(consented_dev_user, calls).post("/v1/chat", json={"message": TOKEN})
    assert r.status_code == 200
    body = r.json()
    assert body["is_crisis"] is True
    assert body["reply"] == fixed_response_prefix(body["language"])
    assert body["crisis"]["resources"] == []
    assert calls.n == 0


def test_fixed_response_unchanged_by_extra_fields():
    url = "https://example.invalid/x"
    plain = build_fixed_response([CrisisResource(name="PLACEHOLDER resource", url=url)])
    extra = build_fixed_response(
        [CrisisResource(name="PLACEHOLDER resource", url=url, id="1", notes="n")]
    )
    assert plain == extra
    assert plain.splitlines()[0] == fixed_response_prefix("en")
