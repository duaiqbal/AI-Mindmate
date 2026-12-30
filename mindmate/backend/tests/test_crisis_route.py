"""Tests for GET /v1/crisis-resources.

Safety requirement: the LLM is never called on this route. The endpoint is
public (no auth, no consent) so unauthenticated users can reach help numbers.
"""
from __future__ import annotations

import ast
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND = Path(__file__).resolve().parents[1]
CRISIS_MODULE = BACKEND / "app" / "api" / "crisis.py"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_client(repo=None):
    """Return a TestClient whose repo is overridden to ``repo`` when given."""
    from app.api import deps
    from app.main import create_app

    application = create_app()
    if repo is not None:
        application.dependency_overrides[deps.get_repository] = lambda: repo
    return TestClient(application, raise_server_exceptions=True)


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------

def test_get_crisis_resources_no_auth_required():
    """The endpoint returns 200 without any Authorization header."""
    client = _make_client()
    # No Authorization header; in jwt mode this should still return 200,
    # not 401, because the route does not depend on get_current_user_id.
    response = client.get("/v1/crisis-resources")
    assert response.status_code == 200, response.text


def test_get_crisis_resources_empty(consented_dev_user):
    """When the repo has no crisis resources the response body is {"resources": []}."""
    repo = consented_dev_user  # InMemoryRepository, already has consent
    client = _make_client(repo)
    response = client.get("/v1/crisis-resources")
    assert response.status_code == 200
    assert response.json() == {"resources": []}


def test_get_crisis_resources_active_only(consented_dev_user):
    """Only active resources are returned; inactive ones are filtered out."""
    repo = consented_dev_user
    repo.add_crisis_resource(
        {
            "id": "res-1",
            "name": "PLACEHOLDER resource",
            "phone": None,
            "url": "https://example.invalid/x",
            "notes": "placeholder notes",
            "country_code": "XX",
            "language": "roman_ur",
            "is_active": True,
        }
    )
    repo.add_crisis_resource(
        {
            "id": "res-2",
            "name": "PLACEHOLDER inactive",
            "phone": None,
            "url": None,
            "notes": None,
            "country_code": "XX",
            "language": "en",
            "is_active": False,
        }
    )
    client = _make_client(repo)
    response = client.get("/v1/crisis-resources")
    assert response.status_code == 200
    data = response.json()
    assert len(data["resources"]) == 1
    assert data["resources"][0]["name"] == "PLACEHOLDER resource"


def test_get_crisis_resources_cache_header(consented_dev_user):
    """The response carries Cache-Control: max-age=300."""
    client = _make_client(consented_dev_user)
    response = client.get("/v1/crisis-resources")
    assert response.status_code == 200
    cc = response.headers.get("cache-control", "")
    assert "max-age=300" in cc, f"Cache-Control was: {cc!r}"


def test_llm_never_called_on_crisis_route():
    """app/api/crisis.py must not import anything from app.llm (static check)."""
    assert CRISIS_MODULE.exists(), f"crisis module not found at {CRISIS_MODULE}"
    source = CRISIS_MODULE.read_text(encoding="utf-8")
    tree = ast.parse(source, filename=str(CRISIS_MODULE))
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                assert not (
                    alias.name == "app.llm" or alias.name.startswith("app.llm.")
                ), f"Found forbidden import: {ast.unparse(node)}"
        elif isinstance(node, ast.ImportFrom):
            module = node.module or ""
            # Resolve relative imports relative to app/api
            if node.level > 0:
                # level 1 = app/api, level 2 = app, level 3+ = out of scope
                parts = ["app", "api"][: 2 - (node.level - 1)] if node.level <= 2 else []
                module = ".".join(parts + ([module] if module else []))
            assert not (
                module == "app.llm" or module.startswith("app.llm.")
            ), f"Found forbidden import: {ast.unparse(node)}"
