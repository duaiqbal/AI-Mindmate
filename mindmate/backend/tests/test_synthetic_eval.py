"""Synthetic evaluation runner and report (ml/eval/synthetic_eval.py)."""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

import pytest

from app.reasoning.evidence import TopicCues
from app.reasoning.insights import detect_pattern_insights
from app.reasoning.policy import load_policy

_PATH = Path(__file__).resolve().parents[2] / "ml" / "eval" / "synthetic_eval.py"
_spec = importlib.util.spec_from_file_location("synthetic_eval", _PATH)
se = importlib.util.module_from_spec(_spec)
sys.modules["synthetic_eval"] = se
_spec.loader.exec_module(se)

_SHIPPED = load_policy()
assert _SHIPPED is not None
# Test-local copy with fewer Monte Carlo samples, for speed only. The shipped
# config/pattern_policy.yaml is unchanged and the script uses it.
FAST = _SHIPPED.model_copy(update={"mc_samples": 1000})
SMALL = {"seed": 5, "n_injected": 2, "n_controls": 2, "grid": (0.90, 0.99), "policy": FAST}


@pytest.fixture(scope="module")
def small_run():
    return se.run_evaluation(**SMALL)


def test_small_run_is_deterministic(small_run):
    assert se.run_evaluation(**SMALL) == small_run


def test_counts_are_consistent_and_per_language(small_run):
    run = small_run
    assert set(run["results"]) == {"en", "roman_ur"}
    for by_combo in run["results"].values():
        assert set(by_combo) == {
            ("day", "none"),
            ("day", "bonferroni"),
            ("message", "none"),
            ("message", "bonferroni"),
        }
        for by_pi in by_combo.values():
            assert run["shipped_pi_0"] in by_pi
            for c in by_pi.values():
                assert (c.n_injected, c.n_controls) == (2, 2)
                assert 0 <= c.recalled <= 2
                assert 0 <= c.injected_false <= 2
                assert 0 <= c.control_false <= 2


def test_units_option_limits_combinations():
    run = se.run_evaluation(**{**SMALL, "n_injected": 1, "n_controls": 1, "units": ("day",)})
    for by_combo in run["results"].values():
        assert set(by_combo) == {("day", "none"), ("day", "bonferroni")}


def test_report_text(small_run):
    text = se.render_report(small_run)
    assert "## Language: en, unit day, multiplicity none" in text
    assert (
        "## Language: roman_ur, unit message, multiplicity bonferroni (shipped combination)" in text
    )
    assert "independently per message" in text
    assert "Seed: 5" in text
    assert "Pattern policy version: pattern-policy-" in text
    assert "2 injected users, 2 control users" in text
    assert "Monte Carlo samples per Pi: 1000" in text
    assert "Real-user performance is unmeasured" in text
    assert "synthetic" in text
    assert "/2 = " in text and "95% CI" in text
    assert "never pooled" in text


def test_report_path_is_mindmate_docs_eval_reports():
    mindmate = Path(__file__).resolve().parents[2]
    assert se.REPORT_PATH == mindmate / "docs" / "eval_reports" / "synthetic_patterns.md"


def test_no_file_written_by_run_or_render():
    before = se.REPORT_PATH.exists()
    mtime = se.REPORT_PATH.stat().st_mtime if before else None
    tiny = {**SMALL, "n_injected": 1, "n_controls": 1, "grid": (0.90,)}
    se.render_report(se.run_evaluation(**tiny))
    assert se.REPORT_PATH.exists() == before
    if before:
        assert se.REPORT_PATH.stat().st_mtime == mtime


def test_cached_path_matches_one_detect_call_per_pi_0():
    cues = TopicCues.load()
    pis = sorted({*se.DEFAULT_GRID, FAST.pi_0})
    config = se.sh.GeneratorConfig(seed=7)
    compared = surfaced = 0
    for language in se.sh.LANGUAGES:
        for user in se.sh.generate_cohort(language, 2, 2, config, cues):
            cached = se.insights_by_pi(user.items, pis, policy=FAST, topics=cues)
            assert len(cached) == 2 * 2 * len(pis)
            for (unit, mult, pi_0), got in cached.items():
                direct = detect_pattern_insights(
                    user.items,
                    policy=FAST.model_copy(
                        update={"pi_0": pi_0, "unit": unit, "multiplicity": mult}
                    ),
                    thresholds=se.THRESHOLDS,
                    topics=cues,
                )
                assert got == direct
                compared += 1
                surfaced += bool(direct)
    assert compared == 2 * 4 * 4 * len(pis)
    assert surfaced > 0  # not vacuous: insights surfaced and were compared field by field
