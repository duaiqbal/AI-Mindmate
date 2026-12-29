"""Evaluate pattern detection on seeded synthetic users (Phase C, tasks 10.2 and 10.4).

Feeds ``synthetic_history`` cohorts into the production detector with the
shipped Pattern_Policy and a grid of ``pi_0`` values. Reports per language
(never pooled): injected-pattern recall and false-insight rates as x/n with
95% Wilson intervals.

Each user is scored once with ``score_candidates``; every ``pi_0`` of the grid
is then applied to the cached candidates with ``select_insights``. These are
the two steps ``detect_pattern_insights`` runs, so the insights equal one
``detect_pattern_insights`` call per ``pi_0`` (a test checks this) while each
Monte Carlo estimate is computed at most once per user.

Definitions (a user is the unit, n counts users):
- recall: injected users with at least one insight whose key equals an injected
  ``topic:emotion`` pair.
- control false-insight rate: control users with at least one insight.
- injected-user false-insight rate: injected users with at least one insight
  for a pair that was not injected.

Detection returns at most two insights per user, so a false insight can crowd
out an injected pair; this is the behavior users would see.

The report is written only when this file is run as a script:

    python ../ml/eval/synthetic_eval.py [--n USERS] [--seed SEED] [--out PATH] [--units day,message]

run from ``mindmate/backend``. ``--n`` is the number of injected users and of
control users per language (default 100 each).
Synthetic data cannot measure real-user performance.
"""

from __future__ import annotations

import argparse
import importlib.util
import sys
import time
from collections.abc import Iterable, Sequence
from dataclasses import asdict, dataclass
from pathlib import Path

_HERE = Path(__file__).resolve().parent  # mindmate/ml/eval
_MINDMATE = _HERE.parents[1]  # mindmate
_BACKEND = _MINDMATE / "backend"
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
from app.reasoning.evidence import EvidenceItem, TopicCues  # noqa: E402
from app.reasoning.insights import (  # noqa: E402
    PatternInsight,
    score_candidates,
    select_insights,
)
from app.reasoning.policy import PatternPolicy, load_policy  # noqa: E402

REPORT_PATH = _MINDMATE / "docs" / "eval_reports" / "synthetic_patterns.md"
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


UNITS = ("day", "message")
MULTIPLICITIES = ("none", "bonferroni")
Combo = tuple[str, str]  # (unit, multiplicity)


def insights_by_pi(
    items: Sequence[EvidenceItem],
    pi_values: Iterable[float],
    *,
    policy: PatternPolicy,
    topics: TopicCues,
    units: Sequence[str] = UNITS,
    multiplicities: Sequence[str] = MULTIPLICITIES,
) -> dict[tuple[str, str, float], list[PatternInsight]]:
    """Score one history once per unit, then apply each multiplicity and ``pi_0``."""
    pi_values = list(pi_values)
    out: dict[tuple[str, str, float], list[PatternInsight]] = {}
    for unit in units:
        candidates = score_candidates(
            items,
            policy=policy.model_copy(update={"unit": unit}),
            thresholds=THRESHOLDS,
            topics=topics,
        )
        for mult in multiplicities:
            for pi_0 in pi_values:
                out[(unit, mult, pi_0)] = select_insights(candidates, pi_0=pi_0, multiplicity=mult)
    return out


def run_evaluation(
    *,
    seed: int = DEFAULT_SEED,
    n_injected: int = DEFAULT_N,
    n_controls: int = DEFAULT_N,
    grid: tuple[float, ...] = DEFAULT_GRID,
    policy: PatternPolicy | None = None,
    units: Sequence[str] = UNITS,
) -> dict:
    """Run the evaluation. Deterministic for fixed arguments. Writes nothing.

    ``policy`` defaults to the shipped Pattern_Policy (tests pass a copy with
    fewer Monte Carlo samples).
    """
    policy = policy if policy is not None else load_policy()
    if policy is None:
        raise RuntimeError("pattern policy unavailable")
    units = tuple(units)
    shipped = policy.pi_0
    pi_values = sorted({*grid, shipped})
    cues = TopicCues.load()
    config = sh.GeneratorConfig(seed=seed)
    combos = [(u, m) for u in units for m in MULTIPLICITIES]

    results: dict[str, dict[Combo, dict[float, Counts]]] = {}
    for language in sh.LANGUAGES:
        cohort = sh.generate_cohort(language, n_injected, n_controls, config, cues)
        # Per (unit, multiplicity, pi_0): [recalled, injected_false, control_false]
        tally = {(u, m, p): [0, 0, 0] for u, m in combos for p in pi_values}
        for user in cohort:
            injected = {f"{t}:{e}" for t, e in user.injected_pairs}
            cached = insights_by_pi(user.items, pi_values, policy=policy, topics=cues, units=units)
            for key, insights in cached.items():
                found = {i.key for i in insights}
                if user.is_control:
                    tally[key][2] += bool(found)
                else:
                    tally[key][0] += bool(found & injected)
                    tally[key][1] += bool(found - injected)
        results[language] = {
            (u, m): {p: Counts(n_injected, n_controls, *tally[(u, m, p)]) for p in pi_values}
            for u, m in combos
        }

    return {
        "seed": seed,
        "policy_version": policy.version,
        "shipped_unit": policy.unit,
        "shipped_multiplicity": policy.multiplicity,
        "units": units,
        "mc_samples": policy.mc_samples,
        "clarify": THRESHOLDS["clarify"],
        "topic_cues_version": cues.version,
        "generator": asdict(config),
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
    g = run["generator"]
    base = ", ".join(f"{k} {v}" for k, v in sh.BASE_WEIGHTS.items())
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
        f"- Monte Carlo samples per Pi: {run['mc_samples']}; "
        f"emotion-day confidence cut: {run['clarify']}",
        f"- Generator: days per user {g['min_days']} to {g['max_days']}; messages per day "
        f"0 to {g['max_messages_per_day']}; topic rate per message and topic "
        f"{g['topic_rate']}; injected pairs per injected user {g['n_injected_pairs']}; "
        f"injected-topic messages relabelled to the injected emotion with probability "
        f"{g['injected_rate']}; labelled confidence {g['top_prob']}; base emotion mix "
        f"{base}",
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
    lines[-1:] = [
        lines[-1],
        "",
        "Counting units: day counts days, message counts messages. Multiplicity: none uses "
        "pi_0 as the threshold; bonferroni uses 1 - (1 - pi_0) / m. The shipped "
        f"combination is {run['shipped_unit']} + {run['shipped_multiplicity']}. "
        "The generator draws emotions independently per message, so the overconfidence "
        "that same-day mood dependence can cause in message-level posteriors cannot "
        "show up in this evaluation.",
    ]
    for language, by_combo in run["results"].items():
        for (unit, mult), by_pi in by_combo.items():
            mark = (
                " (shipped combination)"
                if (unit, mult) == (run["shipped_unit"], run["shipped_multiplicity"])
                else ""
            )
            lines += [
                "",
                f"## Language: {language}, unit {unit}, multiplicity {mult}{mark}",
                "",
                "| pi_0 | Recall | False insight (controls) | False insight (injected users) |",
                "|---|---|---|---|",
            ]
            for pi_0 in run["grid"]:
                c = by_pi[pi_0]
                pmark = " (shipped)" if pi_0 == shipped else ""
                lines.append(
                    f"| {pi_0}{pmark} | {_rate(c.recalled, c.n_injected)} "
                    f"| {_rate(c.control_false, c.n_controls)} "
                    f"| {_rate(c.injected_false, c.n_injected)} |"
                )
    return "\n".join(lines) + "\n"


def main(argv: Sequence[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Synthetic pattern-detection evaluation.")
    parser.add_argument(
        "--n",
        type=int,
        default=DEFAULT_N,
        help="injected users and control users per language (each)",
    )
    parser.add_argument("--seed", type=int, default=DEFAULT_SEED)
    parser.add_argument("--units", default="day,message", help="comma list of day,message")
    parser.add_argument("--out", type=Path, default=REPORT_PATH, help="report file")
    args = parser.parse_args(argv)
    if args.n < 1:
        parser.error("--n must be at least 1")
    units = tuple(u.strip() for u in args.units.split(",") if u.strip())
    if not units or any(u not in UNITS for u in units):
        parser.error("--units must be a comma list of day, message")

    start = time.perf_counter()
    text = render_report(
        run_evaluation(seed=args.seed, n_injected=args.n, n_controls=args.n, units=units)
    )
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(text, encoding="utf-8", newline="\n")
    print(f"wrote {args.out} in {time.perf_counter() - start:.1f} s")


if __name__ == "__main__":
    main()
