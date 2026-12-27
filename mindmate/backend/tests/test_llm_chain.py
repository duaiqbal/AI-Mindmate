"""Provider chain + get_gateway() wiring (no network: httpx.MockTransport)."""
import json

import httpx
import pytest

from app.api.chat import get_gateway
from app.chat import respond
from app.llm.chain import make_chain_provider
from app.llm.cloudflare import make_cloudflare_provider
from app.llm.gateway import LlmError
from app.llm.openrouter import (
    ProviderError,
    RetryableProviderError,
    make_openrouter_provider,
)

CF_TOKEN = "cf-token-not-real-123"
OR_KEY = "sk-or-v1-test-key-not-real"
CF_MODEL = "@cf/google/gemma-4-26b-a4b-it"
OR_MODEL = "google/gemma-4-31b-it:free"


def _ok(text):
    return httpx.Response(200, json={"choices": [{"message": {"content": text}}]})


def _providers(cf_handler, or_handler):
    cf = make_cloudflare_provider(
        account_id="a",
        api_token=CF_TOKEN,
        timeout_seconds=5,
        transport=httpx.MockTransport(cf_handler),
    )
    orp = make_openrouter_provider(
        api_key=OR_KEY,
        base_url="https://openrouter.test/api/v1",
        timeout_seconds=5,
        fallback_models=["fb"],
        transport=httpx.MockTransport(or_handler),
    )
    return cf, orp


def _chain(cf_handler, or_handler):
    cf, orp = _providers(cf_handler, or_handler)
    return make_chain_provider(
        [("cloudflare", cf, CF_MODEL), ("openrouter", orp, OR_MODEL)]
    )


def test_first_provider_answers():
    calls: list[str] = []
    chain = _chain(
        lambda r: calls.append("cf") or _ok("from cf"),
        lambda r: calls.append("or") or _ok("from or"),
    )
    assert chain("ignored", "hi") == "from cf"
    assert calls == ["cf"]
    assert chain.last_model == f"cloudflare:{CF_MODEL}"


def test_429_moves_to_next_provider_and_records_actual_model():
    chain = _chain(
        lambda r: httpx.Response(429),
        lambda r: _ok("from or"),
    )
    assert chain("ignored", "hi") == "from or"
    assert chain.last_model == f"openrouter:{OR_MODEL}"


def test_openrouter_fallback_model_shows_in_provenance():
    def or_handler(r):
        model = json.loads(r.content)["model"]
        return httpx.Response(429) if model == OR_MODEL else _ok("from fb")

    chain = _chain(lambda r: httpx.Response(503), or_handler)
    assert chain("x", "hi") == "from fb"
    assert chain.last_model == "openrouter:fb"


def test_timeout_moves_on():
    def cf_handler(request):
        raise httpx.ConnectTimeout("slow", request=request)

    chain = _chain(cf_handler, lambda r: _ok("from or"))
    assert chain("x", "hi") == "from or"


@pytest.mark.parametrize("status", [400, 401, 403])
def test_hard_error_stops_chain(status):
    calls: list[str] = []
    chain = _chain(
        lambda r: httpx.Response(status),
        lambda r: calls.append("or") or _ok("from or"),
    )
    with pytest.raises(ProviderError) as exc:
        chain("x", "hi")
    assert not isinstance(exc.value, RetryableProviderError)
    assert calls == []


def test_all_fail_lists_status_codes_only():
    chain = _chain(
        lambda r: httpx.Response(429, text=f"{CF_TOKEN} private"),
        lambda r: httpx.Response(503, text=f"{OR_KEY} private"),
    )
    with pytest.raises(RetryableProviderError) as exc:
        chain("x", "hi")
    text = str(exc.value)
    assert "cloudflare: HTTP 429" in text and "openrouter: HTTP 429" in text
    assert CF_TOKEN not in text and OR_KEY not in text and "private" not in text


def test_empty_chain_rejected():
    with pytest.raises(ValueError):
        make_chain_provider([])


# ---- get_gateway() credential combinations (conftest blanks real env) ----


def _env(monkeypatch, *, cf: bool, orr: bool, cf_account: str = "acct"):
    monkeypatch.setenv("CLOUDFLARE_ACCOUNT_ID", cf_account if cf else "")
    monkeypatch.setenv("CLOUDFLARE_API_TOKEN", CF_TOKEN if cf else "")
    monkeypatch.setenv("OPENROUTER_API_KEY", OR_KEY if orr else "")
    monkeypatch.setenv("LLM_MODEL_NAME", OR_MODEL)
    monkeypatch.setenv("CLOUDFLARE_LLM_MODEL", CF_MODEL)
    # Pin values a developer's real .env could otherwise change.
    monkeypatch.setenv("LLM_FALLBACK_MODELS", "fb1,fb2")
    monkeypatch.setenv("LLM_MAX_RETRIES", "1")
    monkeypatch.setenv("LLM_TIMEOUT_SECONDS", "5")
    monkeypatch.setenv("LLM_BASE_URL", "https://openrouter.test/api/v1")


def _patch_transports(monkeypatch, cf_handler, or_handler):
    """Route every httpx.Client built by the providers to mock handlers."""
    real_client = httpx.Client

    def fake_client(*args, **kwargs):
        # Cloudflare calls go to api.cloudflare.com, OpenRouter elsewhere.
        class _Router(httpx.BaseTransport):
            def handle_request(self, request):
                handler = cf_handler if "cloudflare.com" in request.url.host else or_handler
                return handler(request)

        kwargs["transport"] = _Router()
        return real_client(*args, **kwargs)

    monkeypatch.setattr(httpx, "Client", fake_client)


def test_gateway_none_without_credentials(monkeypatch):
    _env(monkeypatch, cf=False, orr=False)
    assert get_gateway() is None


def test_gateway_ignores_half_configured_cloudflare(monkeypatch):
    _env(monkeypatch, cf=True, orr=False, cf_account="  ")
    assert get_gateway() is None


def test_gateway_cloudflare_only(monkeypatch):
    _env(monkeypatch, cf=True, orr=False)
    _patch_transports(monkeypatch, lambda r: _ok("cf reply"), lambda r: _ok("no"))
    gw = get_gateway()
    assert gw is not None and gw.model_name == CF_MODEL
    assert gw.complete("hello") == "cf reply"
    assert gw.last_model_used == f"cloudflare:{CF_MODEL}"


def test_gateway_openrouter_only(monkeypatch):
    _env(monkeypatch, cf=False, orr=True)
    _patch_transports(monkeypatch, lambda r: _ok("no"), lambda r: _ok("or reply"))
    gw = get_gateway()
    assert gw is not None and gw.model_name == OR_MODEL
    assert gw.complete("hello") == "or reply"
    assert gw.last_model_used == f"openrouter:{OR_MODEL}"


def test_gateway_both_prefers_cloudflare_then_falls_back(monkeypatch):
    _env(monkeypatch, cf=True, orr=True)
    cf_status = {"code": 200}

    def cf_handler(request):
        return _ok("cf reply") if cf_status["code"] == 200 else httpx.Response(429)

    _patch_transports(monkeypatch, cf_handler, lambda r: _ok("or reply"))
    gw = get_gateway()
    assert gw is not None and gw.model_name == CF_MODEL
    assert gw.complete("hello") == "cf reply"
    assert gw.last_model_used.startswith("cloudflare:")
    cf_status["code"] = 429
    assert gw.complete("hello") == "or reply"
    assert gw.last_model_used == f"openrouter:{OR_MODEL}"


def test_provenance_shows_answering_provider(monkeypatch):
    _env(monkeypatch, cf=True, orr=True)
    _patch_transports(
        monkeypatch, lambda r: httpx.Response(503), lambda r: _ok("or reply here")
    )
    gw = get_gateway()
    assert gw is not None
    res = respond("I feel low", gateway=gw)
    assert res.used_fallback is False
    assert res.provenance["llm_model"] == CF_MODEL
    assert res.provenance["llm_model_used"] == f"openrouter:{OR_MODEL}"


def test_gateway_retries_are_bounded(monkeypatch):
    _env(monkeypatch, cf=True, orr=True)
    count = {"n": 0}

    def busy(request):
        count["n"] += 1
        return httpx.Response(429)

    _patch_transports(monkeypatch, busy, busy)
    gw = get_gateway()
    assert gw is not None
    gw._sleep = lambda s: None  # no real backoff in tests
    with pytest.raises(LlmError):
        gw.complete("hello")
    # 2 gateway attempts x (1 Cloudflare + 3 OpenRouter models) = 8 calls max.
    assert count["n"] == 8

