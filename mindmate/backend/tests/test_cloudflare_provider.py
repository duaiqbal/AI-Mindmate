"""Cloudflare Workers AI provider (no network: httpx.MockTransport)."""
import json

import httpx
import pytest

from app.llm.cloudflare import make_cloudflare_provider
from app.llm.openrouter import ProviderError, RetryableProviderError

TOKEN = "cf-token-not-real-123"
ACCOUNT = "acct123"
MODEL = "@cf/google/gemma-4-26b-a4b-it"


def _provider(handler):
    return make_cloudflare_provider(
        account_id=ACCOUNT,
        api_token=TOKEN,
        timeout_seconds=5,
        transport=httpx.MockTransport(handler),
    )


def _ok(request: httpx.Request) -> httpx.Response:
    return httpx.Response(
        200, json={"choices": [{"message": {"content": "  hello there \n"}}]}
    )


def test_success_sends_expected_request_and_strips_reply():
    seen: list[httpx.Request] = []

    def handler(request):
        seen.append(request)
        return _ok(request)

    p = _provider(handler)
    assert p(MODEL, "hi") == "hello there"
    req = seen[0]
    assert str(req.url) == (
        "https://api.cloudflare.com/client/v4/accounts/acct123/ai/v1/chat/completions"
    )
    assert req.headers["authorization"] == f"Bearer {TOKEN}"
    body = json.loads(req.content)
    assert body == {
        "model": MODEL,
        "messages": [{"role": "user", "content": "hi"}],
        "max_tokens": 350,
        "temperature": 0.7,
    }
    assert p.last_model == MODEL


@pytest.mark.parametrize("status", [429, 500, 502, 503])
def test_busy_statuses_are_retryable(status):
    p = _provider(lambda r: httpx.Response(status, json={"success": False}))
    with pytest.raises(RetryableProviderError) as exc:
        p(MODEL, "hi")
    assert exc.value.status_code == status
    assert str(status) in str(exc.value)


@pytest.mark.parametrize("status", [400, 401, 403])
def test_key_and_request_errors_are_not_retryable(status):
    p = _provider(lambda r: httpx.Response(status, json={"errors": [{"code": 1}]}))
    with pytest.raises(ProviderError) as exc:
        p(MODEL, "hi")
    assert not isinstance(exc.value, RetryableProviderError)


def test_timeout_is_retryable():
    def handler(request):
        raise httpx.ReadTimeout("slow", request=request)

    with pytest.raises(RetryableProviderError):
        _provider(handler)(MODEL, "hi")


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(200, json={"choices": []}),
        httpx.Response(200, json={"choices": [{"message": {"content": "  "}}]}),
        httpx.Response(200, text="not json"),
    ],
)
def test_unusable_200_is_a_hard_error(response):
    with pytest.raises(ProviderError):
        _provider(lambda r: response)(MODEL, "hi")


def test_token_and_body_never_in_error_text():
    secret_prompt = "my private prompt text"
    cases = [
        httpx.Response(401, text=f"bad {TOKEN} {secret_prompt}"),
        httpx.Response(429, text=f"slow {TOKEN} {secret_prompt}"),
    ]
    for resp in cases:
        with pytest.raises(ProviderError) as exc:
            _provider(lambda r, resp=resp: resp)(MODEL, secret_prompt)
        assert TOKEN not in str(exc.value)
        assert secret_prompt not in str(exc.value)
