"""Provider chain: try providers in order, move on only for temporary errors.

Each entry is ``(name, provider, model)``. The chain is itself a ``Provider``,
so the gateway keeps owning PII masking, timeout and retry. The chain IGNORES
the model name the gateway passes in and uses each entry's own model (the
gateway's ``model_name`` is just a label for the first provider).

Only ``RetryableProviderError`` and httpx timeouts/transport errors move on to
the next provider; any other error (bad key, bad request) stops the chain.
``last_model`` is ``"<name>:<model>"`` of the provider that answered, using the
provider's own ``last_model`` when it has one (e.g. an OpenRouter fallback model).
Error messages contain provider names and status codes only, never content.
"""

from __future__ import annotations

from collections.abc import Sequence

import httpx

from app.llm.gateway import Provider
from app.llm.openrouter import RetryableProviderError

_MOVE_ON = (RetryableProviderError, httpx.TimeoutException, httpx.TransportError)


def _describe(name: str, exc: Exception) -> str:
    if isinstance(exc, RetryableProviderError) and exc.status_code is not None:
        return f"{name}: HTTP {exc.status_code}"
    if isinstance(exc, httpx.TimeoutException):
        return f"{name}: timeout"
    return f"{name}: unavailable"


def make_chain_provider(entries: Sequence[tuple[str, Provider, str]]) -> Provider:
    """Combine ``(name, provider, model)`` entries into one provider."""
    if not entries:
        raise ValueError("provider chain needs at least one provider")

    def chain(_model: str, prompt: str) -> str:
        chain.last_model = None  # type: ignore[attr-defined]
        failures: list[str] = []
        for name, provider, model in entries:
            try:
                reply = provider(model, prompt)
            except _MOVE_ON as exc:
                failures.append(_describe(name, exc))
                continue
            used = getattr(provider, "last_model", None) or model
            chain.last_model = f"{name}:{used}"  # type: ignore[attr-defined]
            return reply
        raise RetryableProviderError(
            "All providers unavailable: " + "; ".join(failures)
        )

    chain.last_model = None  # type: ignore[attr-defined]
    return chain
