"""Cloudflare Workers AI provider (OpenAI-compatible endpoint).

Same interface as the OpenRouter provider: ``(model, masked_prompt) -> reply``
with a ``last_model`` attribute. ``POST
https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1/chat/completions``
with a Bearer API token.

Errors are classified by HTTP status only; response bodies are never echoed
(they could contain the prompt) and neither are headers (they hold the token):
* 429, 5xx, timeouts, network errors -> RetryableProviderError (try next provider)
* anything else non-200 (400, 401, 403, ...) -> ProviderError (hard stop)
"""

from __future__ import annotations

import httpx

from app.llm.gateway import Provider
from app.llm.openrouter import (
    MAX_REPLY_TOKENS,
    ProviderError,
    RetryableProviderError,
)

BASE_URL = "https://api.cloudflare.com/client/v4"


def make_cloudflare_provider(
    *,
    account_id: str,
    api_token: str,
    timeout_seconds: float,
    transport: httpx.BaseTransport | None = None,
) -> Provider:
    """Build a provider callable bound to one account and token."""
    url = f"{BASE_URL}/accounts/{account_id}/ai/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_token}",
        "Content-Type": "application/json",
    }

    def provider(model: str, prompt: str) -> str:
        body = {
            "model": model,
            "messages": [{"role": "user", "content": prompt}],
            "max_tokens": MAX_REPLY_TOKENS,
            "temperature": 0.7,
        }
        try:
            with httpx.Client(timeout=timeout_seconds, transport=transport) as client:
                resp = client.post(url, json=body, headers=headers)
        except httpx.TimeoutException as exc:
            raise RetryableProviderError("Cloudflare request timed out") from exc
        except httpx.TransportError as exc:
            raise RetryableProviderError("Cloudflare network error") from exc

        status = resp.status_code
        if status == 429 or status >= 500:
            raise RetryableProviderError(
                f"Cloudflare returned HTTP {status}", status_code=status
            )
        if status != 200:
            raise ProviderError(f"Cloudflare returned HTTP {status}")
        try:
            content = resp.json()["choices"][0]["message"]["content"]
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise ProviderError("Cloudflare response had no message content") from exc
        if not isinstance(content, str) or not content.strip():
            raise ProviderError("Cloudflare returned an empty reply")
        provider.last_model = model  # type: ignore[attr-defined]
        return content.strip()

    provider.last_model = None  # type: ignore[attr-defined]
    return provider
