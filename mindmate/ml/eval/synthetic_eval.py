"""Evaluate pattern detection on seeded synthetic users (Phase C, task 10.2).

Feeds ``synthetic_history`` cohorts into ``detect_pattern_insights`` with the
shipped Pattern_Policy and a grid of ``pi_0`` values. Reports per language
(never pooled): injected-pattern recall and false-insight rates as x/n with
95% Wilson intervals.

Definitions (a user is the unit, n counts users):
- recall: injected users with at least one insight whose key equals an injected
  ``topic:emotion`` pair.
- control false-insight rate: control users with at least one insight.
- injected-user false-insight rate: injected users with at least one insight
  for a pair that was not injected.

Detection returns at most two insights per user, so a false insight can crowd
out an injected pair; this is the behavior users would see.

The report is written only when this file is run as a script.
Synthetic data cannot measure real-user performance.
"""

from __future__ import annotations

import importlib.util
import sys
from dataclasses import dataclass
from pathlib import Path

_HERE = Path(__file__).resolve().parent
_BACKEND = _HERE.parents[1] / "backend"
if str(_BACKEND) not in sys.path:
    sys.path.insert(0, str(_BACKEND))


def _load_generator():
    name = "synthetic_history"
    if name in sys.modules:
        return sys.modules[name]
    spec = importlib.util.spec_from_file_location(name, _HERE / "synthetic_history.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


sh = _load_generator()

from app.longitudinal.stats import wilson_interval  # noqa: E402
from app.reasoning.evidence import TopicCues  # noqa: E402
from app.reasoning.insights import detect_pattern_insights  # noqa: E402
from app.reasoning.policy import load_policy  # noqa: E402

REPORT_PATH = _HERE.parents[0] / "docs" / "eval_reports" / "synthetic_patterns.md"
DEFAULT_SEED = 20260101
DEFAULT_N = 100
DEFAULT_GRID = (0.80, 0.90, 0.95, 0.99)
# Matches the emotion-day confidence cut used when no threshold file is passed.
THRESHOLDS = {"clarify": 0.55}


@dataclass(frozen=True)
class Counts:
    n_injected: int
    n_controls: int
    recalled: int
    injected_false: int
    control_false: int


def run_evaluation(
    *,
    seed: int = DEFAULT_SEED,
    n_injected: int = DEFAULT_N,
    n_controls: int = DEFAULT_N,
    grid: tuple[float, ...] = DEFAULT_GRID,
) -> dict:
    """Run the evaluation. Deterministic for fixed arguments. Writes nothing."""
    policy = load_policy()
    if policy is None:
        raise RuntimeError("pattern policy unavailable")
    shipped = policy.pi_0
    pi_values = sorted({*grid, shipped})
    cues = TopicCues.load()
    config = sh.GeneratorConfig(seed=seed)

    results: dict[str, dict[float, Counts]] = {}
    for language in sh.LANGUAGES:
        cohort = sh.generate_cohort(language, n_injected, n_controls, config, cues)
        by_pi: dict[float, Counts] = {}
        for pi_0 in pi_values:
            pol = policy.model_copy(update={"pi_0": pi_0})
            recalled = injected_false = control_false = 0
            for user in cohort:
                found = {
                    i.key
                    for i in detect_pattern_insights(
                        user.items, policy=pol, thresholds=THRESHOLDS, topics=cues
                    )
                }
                injected = {f"{t}:{e}" for t, e in user.injected_pairs}
                if user.is_control:
                    control_false += bool(found)
                else:
                    recalled += bool(found & injected)
                    injected_false += bool(found - injected)
            by_pi[pi_0] = Counts(n_injected, n_controls, recalled, injected_false, control_false)
        results[language] = by_pi

    return {
        "seed": seed,
        "policy_version": policy.version,
        "topic_cues_version": cues.version,
        "shipped_pi_0": shipped,
        "grid": pi_values,
        "n_injected": n_injected,
        "n_controls": n_controls,
        "results": results,
    }


def _rate(x: int, n: int) -> str:
    lo, hi = wilson_interval(x, n)
    pct = 100 * x / n if n else 0.0
    return f"{x}/{n} = {pct:.1f}% [95% CI {100 * lo:.1f}, {100 * hi:.1f}]"


def render_report(run: dict) -> str:
    """Render the Markdown report from a run. Pure; writes nothing."""
    shipped = run["shipped_pi_0"]
    lines = [
        "# Synthetic pattern-detection evaluation",
        "",
        f"- Pattern policy version: {run['policy_version']}",
        f"- Topic cues version: {run['topic_cues_version']}",
        f"- Seed: {run['seed']}",
        f"- Cohort per language: {run['n_injected']} injected users, "
        f"{run['n_controls']} control users",
        f"- Shipped pi_0: {shipped} (placeholder awaiting owner and supervisor approval)",
        f"- pi_0 grid: {', '.join(str(p) for p in run['grid'])}",
        "",
        "The data is synthetic: emotion labels are set directly by a seeded generator, "
        "with no emotion model, no LLM and no message text. Real-user performance is "
        "unmeasured. Languages are reported separately and never pooled.",
        "",
        "Definitions: recall counts injected users with an insight for an injected "
        "topic and emotion pair. Control false-insight rate counts control users with "
        "any insight. Injected-user false-insight rate counts injected users with an "
        "insight for a pair that was not injected. Intervals are 95% Wilson intervals.",
    ]
    for language, by_pi in run["results"].items():
        lines += [
            "",
            f"## Language: {language}",
            "",
            "| pi_0 | Recall | False insight (controls) | False insight (injected users) |",
            "|---|---|---|---|",
        ]
        for pi_0 in run["grid"]:
            c = by_pi[pi_0]
            mark = " (shipped)" if pi_0 == shipped else ""
            lines.append(
                f"| {pi_0}{mark} | {_rate(c.recalled, c.n_injected)} "
                f"| {_rate(c.control_false, c.n_controls)} "
                f"| {_rate(c.injected_false, c.n_injected)} |"
            )
    return "\n".join(lines) + "\n"


def main() -> None:
    text = render_report(run_evaluation())
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(text, encoding="utf-8")
    print(f"wrote {REPORT_PATH}")


if __name__ == "__main__":
    main()
