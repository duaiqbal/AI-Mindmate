"""Simple mood trend: per-day average over a window. No fancy stats."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import TYPE_CHECKING

from app.longitudinal.stats import mann_kendall

if TYPE_CHECKING:
    from app.reasoning.policy import PatternPolicy


def compute_trend(moods: list[dict], window_days: int) -> list[dict]:
    """Return per-day average mood + count, sorted by day ascending.

    ``moods`` is a list of rows with 'mood' (int) and 'created_at' (datetime).
    """
    buckets: dict[str, list[int]] = defaultdict(list)
    for m in moods:
        created: datetime = m["created_at"]
        day = created.date().isoformat()
        buckets[day].append(int(m["mood"]))

    points = []
    for day in sorted(buckets):
        vals = buckets[day]
        points.append(
            {
                "day": day,
                "average_mood": round(sum(vals) / len(vals), 2),
                "count": len(vals),
            }
        )
    return points

@dataclass(frozen=True)
class TrendResult:
    label: str  # "rising" | "falling" | "not_enough_evidence"
    n: int
    s: int
    z: float
    p: float
    sen_slope: float


def _not_enough(
    n: int = 0, s: int = 0, z: float = 0.0, p: float = 1.0, slope: float = 0.0
) -> TrendResult:
    return TrendResult("not_enough_evidence", n, s, z, p, slope)


def classify_trend(
    points: Sequence[dict | float], policy: PatternPolicy | None
) -> TrendResult:
    """Label a mood series with the Mann-Kendall test (display EWMA is not used).

    ``points`` is the output of ``compute_trend`` (one dict per day, already the
    average of that day's logs, so several logs on one day count once). Plain
    numbers are also accepted and treated as one value per day. Dict points are
    sorted by day and restricted to the last ``mk_window_days`` calendar days
    ending at the latest day. A higher mood value is better (decision 0006, item 5).
    Label only when n >= mk_min_n and p < mk_alpha; otherwise
    ``not_enough_evidence``. ``policy is None`` gives ``not_enough_evidence``.
    """
    if policy is None:
        return _not_enough()
    if points and isinstance(points[0], dict):
        rows = sorted(points, key=lambda r: r["day"])  # type: ignore[index,arg-type]
        last = date.fromisoformat(str(rows[-1]["day"]))  # type: ignore[index]
        cutoff = last - timedelta(days=policy.mk_window_days - 1)
        series = [
            float(r["average_mood"])  # type: ignore[index]
            for r in rows
            if date.fromisoformat(str(r["day"])) >= cutoff  # type: ignore[index]
        ]
    else:
        series = [float(v) for v in points]  # type: ignore[arg-type]
    n = len(series)
    if n < policy.mk_min_n:
        return _not_enough(n)
    mk = mann_kendall(series)
    if mk.p < policy.mk_alpha and mk.s != 0:
        label = "rising" if mk.s > 0 else "falling"
    else:
        label = "not_enough_evidence"
    return TrendResult(label, mk.n, mk.s, mk.z, mk.p, mk.sen_slope)