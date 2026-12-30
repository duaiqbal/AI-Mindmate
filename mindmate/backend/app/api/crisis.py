"""Public crisis-resources endpoint.

GET /v1/crisis-resources
  - No authentication or consent required: anyone must be able to reach
    help numbers without an account.
  - LLM is NEVER called here (this module must NEVER import app.llm).
  - Response is cacheable for 5 minutes (max-age=300).
  - A separate per-IP rate limiter (10 req/min) prevents bulk scraping.
"""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel

from app.api.deps import get_repository
from app.db.repository import Repository

router = APIRouter(tags=["crisis"])

# ---------------------------------------------------------------------------
# Per-IP rate limiter (10 requests per 60 s)
# ---------------------------------------------------------------------------
_CRISIS_LIMIT = 10
_CRISIS_WINDOW = 60.0

_crisis_hits: dict[str, deque[float]] = defaultdict(deque)
_crisis_lock = threading.Lock()


def _get_client_ip(request: Request) -> str:
    """Best-effort client IP; falls back to 'unknown'."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"


def _check_crisis_rate(request: Request) -> None:
    """Raise 429 if the caller's IP has exceeded 10 requests in 60 s."""
    key = _get_client_ip(request)
    now = time.monotonic()
    with _crisis_lock:
        hits = _crisis_hits[key]
        while hits and hits[0] <= now - _CRISIS_WINDOW:
            hits.popleft()
        if len(hits) >= _CRISIS_LIMIT:
            wait = max(1, int(hits[0] + _CRISIS_WINDOW - now) + 1)
            raise HTTPException(
                status_code=429,
                detail="rate_limited",
                headers={"Retry-After": str(wait)},
            )
        hits.append(now)


# ---------------------------------------------------------------------------
# Response models
# ---------------------------------------------------------------------------


class CrisisResourceOut(BaseModel):
    id: str | None = None
    name: str
    phone: str | None = None
    url: str | None = None
    notes: str | None = None
    country_code: str | None = None
    language: str | None = None


class CrisisResourcesResponse(BaseModel):
    resources: list[CrisisResourceOut]


# ---------------------------------------------------------------------------
# Route
# ---------------------------------------------------------------------------


@router.get(
    "/crisis-resources",
    response_model=CrisisResourcesResponse,
    summary="List active crisis helpline resources (public)",
)
def get_crisis_resources(
    response: Response,
    repo: Repository = Depends(get_repository),
    _rate: Any = Depends(_check_crisis_rate),
) -> CrisisResourcesResponse:
    """Return active crisis helpline resources.

    No authentication or consent is required. The LLM is not invoked.
    """
    response.headers["Cache-Control"] = "max-age=300"
    rows = repo.list_active_resources()
    return CrisisResourcesResponse(resources=[CrisisResourceOut(**r) for r in rows])
