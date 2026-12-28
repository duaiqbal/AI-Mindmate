"""Synthetic evaluation runner and report (ml/eval/synthetic_eval.py)."""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

_PATH = Path(__file__).resolve().parents[2] / "ml" / "eval" / "synthetic_eval.py"
_spec = importlib.util.spec_from_file_location("synthetic_eval", _PATH)
se = importlib.util.module_from_spec(_spec)
sys.modules["synthetic_eval"] = se
_spec.loader.exec_module(se)

SMALL = {"seed": 5, "n_injected": 2, "n_controls": 2, "grid": (0.90, 0.99)}


def test_small_run_is_deterministic():
    assert se.run_evaluation(**SMALL) == se.run_evaluation(**SMALL)


def test_counts_are_consistent_and_per_language():
    run = se.run_evaluation(**SMALL)
    assert set(run["results"]) == {"en", "roman_ur"}
    for by_pi in run["results"].values():
        assert run["shipped_pi_0"] in by_pi
        for c in by_pi.values():
            assert (c.n_injected, c.n_controls) == (2, 2)
            assert 0 <= c.recalled <= 2
            assert 0 <= c.injected_false <= 2
            assert 0 <= c.control_false <= 2


def test_report_text():
    text = se.render_report(se.run_evaluation(**SMALL))
    assert "## Language: en" in text and "## Language: roman_ur" in text
    assert "Seed: 5" in text
    assert "Pattern policy version: pattern-policy-" in text
    assert "2 injected users, 2 control users" in text
    assert "Real-user performance is unmeasured" in text
    assert "synthetic" in text
    assert "/2 = " in text and "95% CI" in text
    assert "never pooled" in text


def test_no_file_written_by_run_or_render():
    before = se.REPORT_PATH.exists()
    mtime = se.REPORT_PATH.stat().st_mtime if before else None
    se.render_report(se.run_evaluation(**SMALL))
    assert se.REPORT_PATH.exists() == before
    if before:
        assert se.REPORT_PATH.stat().st_mtime == mtime
