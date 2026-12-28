"""Concern counting, Dirichlet ranking, ambiguity and presentation (task 6.2)."""

from datetime import date, timedelta

import pytest

from app.reasoning.concerns import (
    Concern,
    ConcernOntology,
    concern_counts,
    present_concerns,
    rank_concerns,
)
from app.reasoning.evidence import EvidenceItem
from app.reasoning.policy import load_policy

ONTO = ConcernOntology(
    version="t-0",
    reviewed_by="",
    concerns=(
        Concern(id="alpha", labels={"en": "Alpha en", "roman_ur": "Alpha ru"}, topics=("study",)),
        Concern(id="beta", labels={"en": "Beta en", "roman_ur": "Beta ru"}, topics=("family",)),
    ),
)
D0 = date(2026, 1, 1)


def _item(i: int, topic: str, emotion: str = "sadness", conf: float = 0.8) -> EvidenceItem:
    probs = {"joy": 0.0, "sadness": 0.0, "fear_anxiety": 0.0, "anger": 0.0, "neutral": 0.0}
    probs[emotion] = conf
    return EvidenceItem(
        message_id=f"m{topic}{i}",
        day=D0 + timedelta(days=i),
        language="en",
        topics=[topic],
        emotion_probs=probs,
        topic_cues_version="t",
    )


@pytest.fixture
def policy():
    p = load_policy()
    assert p is not None
    return p


def test_counts_use_difficult_confident_days():
    items = [
        _item(0, "study"),
        _item(1, "study"),
        _item(2, "study", emotion="joy"),  # not difficult
        _item(3, "study", conf=0.3),  # below clarify threshold
        _item(4, "family"),
    ]
    assert concern_counts(items, ONTO, {"clarify": 0.55}) == {"alpha": 2, "beta": 1}


def test_clear_winner_not_ambiguous(policy):
    res = rank_concerns({"alpha": 40, "beta": 0}, policy)
    assert not res.ambiguous
    assert res.ranking[0].id == "alpha"
    assert res.total_days == 40
    assert present_concerns(res, ONTO, "en") == ["Alpha en"]
    assert present_concerns(res, ONTO, "roman_ur") == ["Alpha ru"]


def test_near_tie_is_ambiguous(policy):
    res = rank_concerns({"alpha": 10, "beta": 9}, policy)
    assert res.ambiguous
    assert present_concerns(res, ONTO, "en") == ["Alpha en", "Beta en"]


def test_total_below_minimum_is_ambiguous(policy):
    assert policy.min_concern_days >= 1
    res = rank_concerns({"alpha": 0, "beta": 0}, policy)
    assert res.ambiguous
    assert res.total_days == 0
    assert present_concerns(res, ONTO, "en") == []


def test_low_total_with_clear_gap_still_ambiguous(policy):
    low = policy.model_copy(update={"min_concern_days": 50})
    res = rank_concerns({"alpha": 40, "beta": 0}, low)
    assert res.ambiguous


def test_ambiguous_with_single_concern_gives_no_single_answer(policy):
    res = rank_concerns({"alpha": 1, "beta": 0}, policy)
    assert res.ambiguous
    assert present_concerns(res, ONTO, "en") == []


def test_means_sum_to_one_and_intervals_for_top_two(policy):
    res = rank_concerns({"alpha": 5, "beta": 2, "gamma": 0}, policy)
    assert sum(r.mean for r in res.ranking) == pytest.approx(1.0, abs=1e-9)
    assert all(0.0 <= r.mean <= 1.0 for r in res.ranking)
    assert [r.id for r in res.ranking] == ["alpha", "beta", "gamma"]
    assert res.ranking[0].interval is not None and res.ranking[1].interval is not None
    assert res.ranking[2].interval is None


def test_ranking_is_reproducible(policy):
    a = rank_concerns({"alpha": 6, "beta": 4}, policy)
    b = rank_concerns({"alpha": 6, "beta": 4}, policy)
    assert a == b
