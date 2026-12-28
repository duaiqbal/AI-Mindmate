"""Synthetic history generator (ml/eval/synthetic_history.py). Fast, no model, no LLM."""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

import pytest

from app.reasoning.evidence import TopicCues

_PATH = Path(__file__).resolve().parents[2] / "ml" / "eval" / "synthetic_history.py"
_spec = importlib.util.spec_from_file_location("synthetic_history", _PATH)
sh = importlib.util.module_from_spec(_spec)
sys.modules["synthetic_history"] = sh
_spec.loader.exec_module(sh)

CUES = TopicCues.load()
CFG = sh.GeneratorConfig(seed=7)


def test_same_seed_gives_identical_users():
    a = sh.generate_cohort("en", 2, 2, CFG, CUES)
    b = sh.generate_cohort("en", 2, 2, CFG, CUES)
    assert a == b
    c = sh.generate_cohort("en", 2, 2, sh.GeneratorConfig(seed=8), CUES)
    assert a != c


@pytest.mark.parametrize("language", ["en", "roman_ur"])
def test_shape_and_topics_from_config(language):
    users = sh.generate_cohort(language, 2, 1, CFG, CUES)
    for u in users:
        days = {i.day for i in u.items}
        assert 1 < len(days) <= 90
        span = (max(days) - min(days)).days + 1
        assert 55 <= span <= 90
        for i in u.items:
            assert i.language == language
            assert set(i.topics) <= set(CUES.topic_keys)
            assert abs(sum(i.emotion_probs.values()) - 1.0) < 1e-9
            assert i.topic_cues_version == CUES.version
        for t, e in u.injected_pairs:
            assert t in CUES.topic_keys and e in sh.DIFFICULT
    assert [u.is_control for u in users] == [False, False, True]


def test_injected_pair_occurs_at_configured_rate():
    cfg = sh.GeneratorConfig(seed=11, min_days=90, max_days=90, max_messages_per_day=3)
    for idx in range(3):
        u = sh.generate_user(idx, "en", injected=True, config=cfg, cues=CUES)
        topic, emo = u.injected_pairs[0]
        on, off = sh.emotion_rate(u.items, topic, emo)
        assert abs(on - cfg.injected_rate) < 0.12
        assert off < 0.35


def test_controls_have_equal_rates_across_topic_and_non_topic():
    cfg = sh.GeneratorConfig(seed=13, min_days=90, max_days=90, max_messages_per_day=3)
    diffs = []
    for idx in range(4):
        u = sh.generate_user(idx, "roman_ur", injected=False, config=cfg, cues=CUES)
        assert u.injected_pairs == ()
        for t in CUES.topic_keys:
            for e in sh.DIFFICULT:
                on, off = sh.emotion_rate(u.items, t, e)
                diffs.append(abs(on - off))
    assert sum(diffs) / len(diffs) < 0.06
    assert max(diffs) < 0.25


def test_unsupported_language_rejected():
    with pytest.raises(ValueError):
        sh.generate_user(0, "ur", injected=False, cues=CUES)
