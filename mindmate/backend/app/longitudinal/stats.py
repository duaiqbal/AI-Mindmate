"""Pure-Python statistics for the reasoning engine (standard library only).

Mann-Kendall trend test, Sen slope, Beta/Dirichlet posteriors, Monte Carlo
helpers with explicit seeds, and the Wilson interval.
"""

from __future__ import annotations

import math
import random
from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass
from statistics import median


@dataclass(frozen=True)
class MannKendall:
    n: int
    s: int
    var_s: float
    z: float
    p: float
    sen_slope: float


def _sgn(v: float) -> int:
    return (v > 0) - (v < 0)


def _normal_cdf(z: float) -> float:
    return 0.5 * (1.0 + math.erf(z / math.sqrt(2.0)))


def sen_slope(x: Sequence[float]) -> float:
    """Median of (x_j - x_i) / (j - i) over all i < j. 0.0 when n < 2."""
    n = len(x)
    if n < 2:
        return 0.0
    slopes = [(x[j] - x[i]) / (j - i) for i in range(n - 1) for j in range(i + 1, n)]
    return float(median(slopes))


def mann_kendall(x: Sequence[float]) -> MannKendall:
    """Tie-corrected Mann-Kendall test with continuity correction (two-sided)."""
    n = len(x)
    if n < 2:
        return MannKendall(n=n, s=0, var_s=0.0, z=0.0, p=1.0, sen_slope=0.0)
    s = sum(_sgn(x[j] - x[i]) for i in range(n - 1) for j in range(i + 1, n))
    tie_term = sum(t * (t - 1) * (2 * t + 5) for t in Counter(x).values() if t > 1)
    var_s = (n * (n - 1) * (2 * n + 5) - tie_term) / 18.0
    if var_s <= 0.0 or s == 0:
        z = 0.0
    elif s > 0:
        z = (s - 1) / math.sqrt(var_s)
    else:
        z = (s + 1) / math.sqrt(var_s)
    p = 1.0 if z == 0.0 else min(1.0, max(0.0, 2.0 * (1.0 - _normal_cdf(abs(z)))))
    return MannKendall(n=n, s=s, var_s=var_s, z=z, p=p, sen_slope=sen_slope(x))


def beta_posterior(k: int, n: int, a: float) -> tuple[float, float]:
    """Beta(a + k, a + n - k) after k successes in n trials."""
    if a <= 0:
        raise ValueError("prior parameter a must be > 0")
    if not 0 <= k <= n:
        raise ValueError("require 0 <= k <= n")
    return (a + k, a + n - k)


def beta_mean(alpha: float, beta: float) -> float:
    return alpha / (alpha + beta)


def prob_greater(
    t: tuple[float, float],
    i: tuple[float, float],
    *,
    samples: int,
    seed: int,
) -> float:
    """Monte Carlo estimate of P(theta_t > theta_i); reproducible for a seed."""
    if samples < 1:
        raise ValueError("samples must be >= 1")
    rng = random.Random(seed)
    wins = 0
    for _ in range(samples):
        if rng.betavariate(t[0], t[1]) > rng.betavariate(i[0], i[1]):
            wins += 1
    return wins / samples


def dirichlet_posterior(counts: Sequence[int]) -> list[float]:
    """Dirichlet(1 + N) parameters from non-negative counts."""
    if any(c < 0 for c in counts):
        raise ValueError("counts must be non-negative")
    return [1.0 + c for c in counts]


def dirichlet_means(alpha: Sequence[float]) -> list[float]:
    total = sum(alpha)
    return [a / total for a in alpha]


def credible_interval(
    alpha: Sequence[float],
    index: int,
    *,
    level: float,
    samples: int,
    seed: int,
) -> tuple[float, float]:
    """Equal-tailed interval of the Beta(alpha_c, alpha_0 - alpha_c) marginal."""
    if not 0.0 < level < 1.0:
        raise ValueError("level must be in (0, 1)")
    if samples < 1:
        raise ValueError("samples must be >= 1")
    a_c = alpha[index]
    rest = sum(alpha) - a_c
    if rest <= 0:
        return (1.0, 1.0)
    rng = random.Random(seed)
    draws = sorted(rng.betavariate(a_c, rest) for _ in range(samples))
    tail = (1.0 - level) / 2.0
    lo = draws[min(samples - 1, int(math.floor(tail * samples)))]
    hi = draws[min(samples - 1, max(0, int(math.ceil((1.0 - tail) * samples)) - 1))]
    return (lo, max(lo, hi))


def wilson_interval(successes: int, n: int, z: float = 1.96) -> tuple[float, float]:
    """Wilson score interval; (0, 1) when n == 0."""
    if n <= 0:
        return (0.0, 1.0)
    if not 0 <= successes <= n:
        raise ValueError("require 0 <= successes <= n")
    phat = successes / n
    z2 = z * z
    denom = 1.0 + z2 / n
    centre = (phat + z2 / (2 * n)) / denom
    half = z * math.sqrt(phat * (1 - phat) / n + z2 / (4 * n * n)) / denom
    return (max(0.0, centre - half), min(1.0, centre + half))
