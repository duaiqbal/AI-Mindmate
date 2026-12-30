"""GET /v1/mood/trends: the Mann-Kendall ``trend`` object beside the old fields.

Mood rows are seeded in the in-memory repository on whole past UTC days, so no day
boundary depends on the clock. The shipped policy decides the label (placeholders:
mk_min_n 7, mk_alpha 0.05, mk_window_days 30). A higher mood value is better
(decision 0006, item 5), so ``rising`` means improving mood.
"""

from __future__ import annotations

from datetime import UTC, datetime, time, timedelta

import pytest
from fastapi.testclient import TestClient

from app.auth import DEV_USER_ID
from app.longitudinal import compute_trend
from app.main import create_app
from app.reasoning import load_policy

POLICY = load_policy()
TREND_KEYS = {
    "label", "n", "s", "z", "p", "sen_slope", "policy_version", "min_n", "alpha", "window_days",
}  # fmt: skip
RISING = [1, 1, 2, 2, 3, 3, 4, 5]  # 8 days that never fall: S = 25, p about 0.002


def store(repo, rows):
    """Put mood rows straight into the in-memory repository (add_mood stamps 'now')."""
    repo._moods[DEV_USER_ID].extend(rows)
    return rows


def log_days(repo, days, *, ago=0):
    """Log moods on whole UTC days before today, oldest first; the last item is yesterday.

    Each item is one mood value, or a list of values logged that day (09:00, 10:00, ...).
    ``ago`` moves every day that many days further into the past. Returns the rows.
    """
    today = datetime.now(UTC).date()
    rows = []
    for i, item in enumerate(days):
        day = today - timedelta(days=ago + len(days) - i)
        for j, mood in enumerate(item if isinstance(item, list) else [item]):
            rows.append(
                {
                    "id": f"mood-{ago}-{i}-{j}",
                    "mood": mood,
                    "note": None,
                    "created_at": datetime.combine(day, time(hour=9 + j), tzinfo=UTC),
                }
            )
    return store(repo, rows)


def get_trends(**params) -> dict:
    r = TestClient(create_app()).get("/v1/mood/trends", params=params)
    assert r.status_code == 200
    return r.json()


@pytest.mark.parametrize("days", [[], [1, 1, 2, 3, 4, 5]], ids=["no logs", "six days"])
def test_fewer_than_seven_days_is_not_enough_evidence(consented_dev_user, days):
    log_days(consented_dev_user, days)

    trend = get_trends()["trend"]

    assert trend["label"] == "not_enough_evidence"
    assert trend["n"] == len(days)
    assert trend["policy_version"] == POLICY.version


def test_trend_carries_the_policy_limits(consented_dev_user):
    trend = get_trends()["trend"]

    assert trend["min_n"] == POLICY.mk_min_n
    assert trend["alpha"] == POLICY.mk_alpha
    assert trend["window_days"] == POLICY.mk_window_days


def test_eight_days_that_never_fall_are_rising(consented_dev_user):
    log_days(consented_dev_user, RISING)

    trend = get_trends()["trend"]

    assert trend["label"] == "rising"
    assert (trend["n"], trend["s"]) == (8, 25)
    assert trend["z"] > 0 and trend["p"] < POLICY.mk_alpha and trend["sen_slope"] > 0


def test_eight_days_that_never_rise_are_falling(consented_dev_user):
    log_days(consented_dev_user, RISING[::-1])

    trend = get_trends()["trend"]

    assert trend["label"] == "falling"
    assert (trend["n"], trend["s"]) == (8, -25)
    assert trend["z"] < 0 and trend["p"] < POLICY.mk_alpha and trend["sen_slope"] < 0


def test_plan_example_is_not_enough_evidence_with_p_about_a_tenth(consented_dev_user):
    log_days(consented_dev_user, [4, 3, 3, 2, 2, 3, 2])

    trend = get_trends()["trend"]

    assert trend["label"] == "not_enough_evidence"
    assert (trend["n"], trend["s"]) == (7, -11)
    assert trend["z"] == pytest.approx(-1.64, abs=0.005)
    assert trend["p"] == pytest.approx(0.10, abs=0.005)


def test_several_logs_on_one_day_count_as_one_value(consented_dev_user):
    # Eight logs on four days. Counted one by one they would rise (p about 0.003);
    # counted by day there are 4 values, below the minimum of 7.
    log_days(consented_dev_user, [[1, 1], [2, 2], [3, 3], [4, 4]])

    body = get_trends(window_days=90)

    assert body["trend"]["label"] == "not_enough_evidence"
    assert body["trend"]["n"] == 4
    assert [p["count"] for p in body["points"]] == [2, 2, 2, 2]


def test_window_days_and_points_are_unchanged(consented_dev_user):
    rows = log_days(consented_dev_user, [1, 1, [2, 4], 2, 3, 3, 4, 5])

    body = get_trends(window_days=90)

    assert set(body) == {"window_days", "points", "trend"}
    assert set(body["trend"]) == TREND_KEYS
    assert body["window_days"] == 90
    assert body["points"] == compute_trend(rows, 90)
    assert all(set(p) == {"day", "average_mood", "count"} for p in body["points"])
    assert (body["points"][2]["average_mood"], body["points"][2]["count"]) == (3.0, 2)


def test_window_days_narrows_points_but_not_the_trend(consented_dev_user):
    now = datetime.now(UTC)
    # k days and 30 minutes ago, newest first, so the series rises towards today.
    rows = store(
        consented_dev_user,
        [
            {
                "id": f"mood-{k}",
                "mood": mood,
                "note": None,
                "created_at": now - timedelta(days=k, minutes=30),
            }
            for k, mood in enumerate(reversed(RISING))
        ],
    )

    narrow = get_trends(window_days=2)

    assert narrow["window_days"] == 2
    assert narrow["points"] == compute_trend(rows[:2], 2)  # the two newest days only
    assert narrow["trend"]["label"] == "rising" and narrow["trend"]["n"] == 8
    assert narrow["trend"] == get_trends(window_days=90)["trend"]


def test_logs_older_than_the_trend_window_do_not_count(consented_dev_user):
    rows = log_days(consented_dev_user, RISING, ago=POLICY.mk_window_days + 10)

    body = get_trends(window_days=90)

    assert body["points"] == compute_trend(rows, 90)  # the old days are still listed
    assert body["trend"]["label"] == "not_enough_evidence" and body["trend"]["n"] == 0


def test_unavailable_policy_reports_not_enough_evidence(consented_dev_user, monkeypatch, tmp_path):
    rows = log_days(consented_dev_user, RISING)
    monkeypatch.setattr("app.reasoning.policy._CONFIG_DIR", tmp_path)  # no pattern_policy.yaml

    body = get_trends(window_days=90)

    assert body["trend"] == {
        "label": "not_enough_evidence",
        "n": 0,
        "s": 0,
        "z": 0.0,
        "p": 1.0,
        "sen_slope": 0.0,
        "policy_version": "unavailable",
        "min_n": None,
        "alpha": None,
        "window_days": None,
    }
    assert body["points"] == compute_trend(rows, 90)
