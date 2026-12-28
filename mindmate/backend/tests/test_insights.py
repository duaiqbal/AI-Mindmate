"""Recurrence insights: policy gate, hedged question, corrections."""

from datetime import date, timedelta

from app.reasoning.evidence import EvidenceItem, TopicCues
from app.reasoning.insights import detect_pattern_insights
from app.reasoning.policy import Priors, load_policy

CUES = TopicCues.load()
TH = {"clarify": 0.55}
D0 = date(2026, 1, 1)
SAD = {"joy": 0.02, "sadness": 0.9, "fear_anxiety": 0.03, "anger": 0.02, "neutral": 0.03}
NEU = {"joy": 0.05, "sadness": 0.05, "fear_anxiety": 0.05, "anger": 0.05, "neutral": 0.8}


def _item(i, offset, topics, probs, lang="en"):
    return EvidenceItem(
        id=f"e{i}",
        message_id=f"m{i}",
        day=D0 + timedelta(days=offset),
        language=lang,
        topics=topics,
        emotion_probs=probs,
        topic_cues_version="t",
    )


def _history(topic_offsets, other_offsets, other_sad=(), lang="en"):
    items = [
        _item(i, o, ["work"], SAD, lang) for i, o in enumerate(topic_offsets)
    ]
    base = len(items)
    for j, o in enumerate(other_offsets):
        items.append(_item(base + j, o, [], SAD if o in other_sad else NEU, lang))
    return items


GOOD = _history([0, 5, 10, 15, 20], [1, 2, 3, 4, 6, 7], other_sad=(1,))


def _policy(**kw):
    p = load_policy()
    assert p is not None
    return p.model_copy(update=kw)


def _run(items, policy=None, rejected=frozenset()):
    return detect_pattern_insights(
        items,
        policy=policy if policy is not None else _policy(),
        thresholds=TH,
        rejected_keys=rejected,
        topics=CUES,
    )


def test_history_meeting_every_threshold_surfaces():
    out = _run(GOOD)
    assert [i.key for i in out] == ["work:sadness"]
    ins = out[0]
    assert (ins.n, ins.k, ins.n_i, ins.k_i) == (5, 5, 6, 1)
    assert ins.pi_primary >= 0.9 and ins.pi_jeffreys >= 0.9
    assert ins.evidence_ids and len(ins.evidence_ids) <= 5
    assert ins.policy_version == _policy().version


def test_none_policy_returns_nothing():
    assert detect_pattern_insights(
        GOOD, policy=None, thresholds=TH, rejected_keys=frozenset(), topics=CUES
    ) == []


def test_two_topic_days_never_surface():
    assert _run(_history([0, 20], [1, 2, 3, 4, 6, 7], other_sad=(1,))) == []


def test_topic_days_below_minimum_blocked():
    assert _run(GOOD, _policy(min_topic_days=6)) == []


def test_span_below_minimum_blocked():
    items = _history([0, 3, 6, 9, 12], [1, 2, 4, 5, 7, 8])
    assert _run(items, _policy(min_span_days=14)) == []
    assert _run(items, _policy(min_span_days=12)) != []


def test_too_few_non_topic_days_blocked():
    items = _history([0, 5, 10, 15, 20], [1, 2])
    assert _run(items) == []


def test_pi_below_pi_0_blocked():
    items = _history([0, 5, 10], [1, 2, 3, 4, 6, 7, 8, 9, 11, 12])
    items[0] = _item(100, 0, ["work"], NEU)  # only 2 of 3 topic days sad
    items += [_item(200 + o, o, [], SAD) for o in (13, 14, 15, 16, 17)]
    assert _run(items, _policy(pi_0=0.99, min_span_days=0)) == []


def test_jeffreys_robustness_blocks():
    # A huge Jeffreys prior swamps the data, so only the robustness gate fails.
    strict = _policy(
        priors=Priors(primary=1.0, jeffreys=200.0), require_prior_robust=True
    )
    assert _run(GOOD, strict) == []
    lenient = strict.model_copy(update={"require_prior_robust": False})
    assert len(_run(GOOD, lenient)) == 1


def test_rejected_key_never_returned():
    assert _run(GOOD, rejected={"work:sadness"}) == []


def test_low_confidence_days_do_not_count():
    weak = {**SAD, "sadness": 0.4, "neutral": 0.38}
    items = [_item(i, o, ["work"], weak) for i, o in enumerate([0, 5, 10, 15, 20])]
    items += [_item(50 + o, o, [], NEU) for o in (1, 2, 3, 4)]
    assert _run(items) == []


def test_joy_and_neutral_never_form_insights():
    joy = {"joy": 0.9, "sadness": 0.02, "fear_anxiety": 0.02, "anger": 0.02, "neutral": 0.04}
    items = [_item(i, o, ["work"], joy) for i, o in enumerate([0, 5, 10, 15, 20])]
    items += [_item(50 + o, o, [], NEU) for o in (1, 2, 3, 4)]
    assert _run(items) == []


def test_question_is_hedged_and_states_no_cause():
    q = _run(GOOD)[0].question.lower()
    assert q.endswith("?")
    assert "am i off" in q
    for banned in ("because", "caused", "cause", "due to", "result of", "reason"):
        assert banned not in q


def test_roman_urdu_question_hedged():
    items = _history([0, 5, 10, 15, 20], [1, 2, 3, 4, 6, 7], (1,), lang="roman_ur")
    q = _run(items)[0].question.lower()
    assert q.endswith("?")
    assert "kaam" in q and "ghalat" in q
    assert "kyunke" not in q and "wajah" not in q


def test_at_most_two_insights_and_deterministic():
    # Inputs changed in task 5.5. The old inputs added separate sad study and
    # money messages on the work days. Under the shipped `unit: message`
    # (pattern-policy-0.2.0) those join the work baseline, as work does theirs,
    # so no pair passed and the cap check was vacuous. Here one sad message per
    # topic-day names all three topics: each topic has GOOD's counts, all three
    # sadness pairs pass (m = 9) and the cap keeps two.
    three = ["money", "study", "work"]
    items = [_item(i, o, three, SAD) for i, o in enumerate([0, 5, 10, 15, 20])]
    items += GOOD[5:]  # the six non-topic days, one of them sad
    out = _run(items)
    assert len(out) == 2
    rest = _run(items, rejected={i.key for i in out})
    assert [i.key for i in rest] == ["work:sadness"]  # the third pair also passed
    assert out == _run(items)
