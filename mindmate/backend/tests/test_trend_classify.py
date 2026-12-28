"""classify_trend: Mann-Kendall label from daily mood points."""

from __future__ import annotations

from datetime import date, timedelta

import pytest

from app.longitudinal.trend import classify_trend
from app.reasoning.policy import load_policy

POLICY = load_policy()


def _pts(values):
    start = date(2026, 1, 1)
    return [
        {"day": (start + timedelta(days=i)).isoformat(), "average_mood": v, "count": 1}
        for i, v in enumerate(values)
    ]


def test_shipped_policy_loads():
    assert POLICY is not None


def test_plan_example_is_not_enough_evidence():
    r = classify_trend(_pts([4, 3, 3, 2, 2, 3, 2]), POLICY)
    assert r.label == "not_enough_evidence"
    assert r.n == 7 and r.s == -11
    assert r.p == pytest.approx(0.10, abs=0.005)


def test_rising_and_falling():
    up = list(range(1, 9))
    assert classify_trend(_pts(up), POLICY).label == "rising"
    assert classify_trend(_pts(up[::-1]), POLICY).label == "falling"


def test_six_values_not_enough():
    r = classify_trend(_pts([1, 2, 3, 4, 5, 6]), POLICY)
    assert r.label == "not_enough_evidence" and r.n == 6


def test_constant_not_enough():
    r = classify_trend(_pts([3] * 10), POLICY)
    assert r.label == "not_enough_evidence" and r.p == 1.0


def test_policy_none():
    assert classify_trend(_pts(range(1, 9)), None).label == "not_enough_evidence"


def test_plain_numbers_accepted():
    assert classify_trend(list(range(1, 9)), POLICY).label == "rising"


def test_window_restricts_days():
    old = _pts([5, 4, 3, 2, 1, 1, 1, 1])  # falling, long before window
    far = date(2026, 6, 1)
    recent = [
        {"day": (far + timedelta(days=i)).isoformat(), "average_mood": v, "count": 1}
        for i, v in enumerate([1, 2, 3])
    ]
    r = classify_trend(old + recent, POLICY)
    assert r.n == 3 and r.label == "not_enough_evidence"
