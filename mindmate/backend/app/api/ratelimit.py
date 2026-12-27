"""Per-user sliding-window rate limiter.

State is in process memory: with several worker processes each one keeps its
own window, so the effective limit is ``limit x workers``. A shared store
(for example Redis) would be needed to enforce it globally; that is out of
scope here.
"""

from __future__ import annotations

import math
import threading
import time
from collections import defaultdict, deque
from collections.abc import Callable

from fastapi import Depends, HTTPException

from app.api.deps import require_consent
from app.config import RateLimitSettings


class SlidingWindowLimiter:
    """Allow at most ``limit`` hits per ``window`` seconds for each key."""

    def __init__(
        self,
        limit: int,
        window_seconds: float = 60.0,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        if limit < 1:
            raise ValueError("limit must be >= 1")
        self.limit = limit
        self.window = window_seconds
        self._clock = clock
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, key: str) -> int:
        """Record a hit. Return 0 if allowed, else seconds (>= 1) to wait."""
        now = self._clock()
        with self._lock:
            hits = self._hits[key]
            while hits and hits[0] <= now - self.window:
                hits.popleft()
            if len(hits) >= self.limit:
                return max(1, math.ceil(hits[0] + self.window - now))
            hits.append(now)
            return 0


_limiter: SlidingWindowLimiter | None = None
_clock: Callable[[], float] = time.monotonic  # tests may replace this


def get_limiter() -> SlidingWindowLimiter:
    """Process-wide limiter, rebuilt if the configured limit changes."""
    global _limiter
    limit = RateLimitSettings().chat_rate_limit_per_minute
    if _limiter is None or _limiter.limit != limit:
        _limiter = SlidingWindowLimiter(limit, 60.0, clock=lambda: _clock())
    return _limiter


def reset_limiter() -> None:
    """Forget all windows (tests)."""
    global _limiter
    _limiter = None


def enforce_chat_rate_limit(
    user_id: str = Depends(require_consent),
    limiter: SlidingWindowLimiter = Depends(get_limiter),
) -> str:
    """Runs after auth and consent, so 401/403 requests do not use the quota."""
    wait = limiter.check(user_id)
    if wait:
        raise HTTPException(
            status_code=429,
            detail="rate_limited",
            headers={"Retry-After": str(wait)},
        )
    return user_id
