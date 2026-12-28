"""Hand-computed checks for app.longitudinal.stats (task 2.2).

Every expected value below is derived by hand in a comment, independent of
stats.py.

Plan figure P(Beta(5,2) > Beta(6,16)) ~ 0.99: the exact value, computed in
closed form below, is 0.9848 (Monte Carlo, seed 1, 200000 samples: 0.98526).
The exact value rounds to 0.98, so the plan's figure is only approximately
right and is recorded as UNVERIFIED (see decision record 0006). The tests
assert the computed values, not the plan's figure.
"""

from __future__ import annotations

import math
from fractions import Fraction

import pytest

from app.longitudinal.stats import (
    beta_mean,
    beta_posterior,
    mann_kendall,
    prob_greater,
    wilson_interval,
)

SERIES = [4, 3, 3, 2, 2, 3, 2]


def test_mann_kendall_hand_series():
    # Pairs i<j, sgn(x_j - x_i), row by i:
    #   i=0 (4): -1 x6                      -> -6
    #   i=1 (3): 3:0, 2:-1, 2:-1, 3:0, 2:-1 -> -3
    #   i=2 (3): 2:-1, 2:-1, 3:0, 2:-1      -> -3
    #   i=3 (2): 2:0, 3:+1, 2:0             -> +1
    #   i=4 (2): 3:+1, 2:0                  -> +1
    #   i=5 (3): 2:-1                       -> -1
    # S = -6 -3 -3 +1 +1 -1 = -11
    # Ties: value 3 x3, value 2 x3 -> each t(t-1)(2t+5) = 3*2*11 = 66, sum 132
    # Var = (7*6*19 - 132) / 18 = (798 - 132) / 18 = 37
    # Z = (S + 1) / sqrt(37) = -10 / 6.0828 = -1.644
    # p = 2 * (1 - Phi(1.644)) ~ 0.100
    r = mann_kendall(SERIES)
    assert r.n == 7
    assert r.s == -11
    assert r.var_s == pytest.approx(37.0)
    assert round(r.z, 2) == -1.64
    assert r.p == pytest.approx(0.10, abs=0.005)
    # Sen slope: median of the 21 pairwise slopes. Negatives dominate, the
    # median is not asserted by hand beyond its sign.
    assert r.sen_slope <= 0


def test_beta_posterior_and_means():
    # k=4, n=5, a=1 -> Beta(1+4, 1+1) = Beta(5, 2); mean 5/7 = 0.7143
    assert beta_posterior(4, 5, 1.0) == (5.0, 2.0)
    assert beta_mean(5.0, 2.0) == pytest.approx(5 / 7)
    assert round(beta_mean(5.0, 2.0), 3) == 0.714
    # k=5, n=20, a=1 -> Beta(1+5, 1+15) = Beta(6, 16); mean 6/22 = 0.2727
    assert beta_posterior(5, 20, 1.0) == (6.0, 16.0)
    assert beta_mean(6.0, 16.0) == pytest.approx(6 / 22)
    assert round(beta_mean(6.0, 16.0), 3) == 0.273


def _exact_prob_greater() -> Fraction:
    """P(X > Y), X ~ Beta(5,2), Y ~ Beta(6,16), exact rational arithmetic.

    Beta(5,2) pdf = 30 x^4 (1-x), so its survival function is
    S_X(y) = 1 - 6 y^5 + 5 y^6.
    P(X > Y) = E[S_X(Y)] = 1 - 6 E[Y^5] + 5 E[Y^6], with the Beta(6,16)
    moments E[Y^k] = prod_{j<k} (6 + j) / (22 + j).
    """

    def moment(k: int) -> Fraction:
        out = Fraction(1)
        for j in range(k):
            out *= Fraction(6 + j, 22 + j)
        return out

    return 1 - 6 * moment(5) + 5 * moment(6)


def test_prob_greater_exact_value_by_hand():
    # E[Y^5] = (6*7*8*9*10)/(22*23*24*25*26) = 30240/7893600 = 0.0038309
    # E[Y^6] = E[Y^5] * 11/27                              = 0.0015607
    # P = 1 - 6*0.0038309 + 5*0.0015607 = 1 - 0.022985 + 0.007804 = 0.98482
    exact = _exact_prob_greater()
    assert float(exact) == pytest.approx(0.98482, abs=1e-4)
    assert not round(float(exact), 2) == 0.99  # plan figure not reproduced at 2 d.p.


def test_prob_greater_monte_carlo_matches_exact():
    exact = float(_exact_prob_greater())
    samples = 200_000
    p = prob_greater((5.0, 2.0), (6.0, 16.0), samples=samples, seed=1)
    # Tolerance: 4 standard errors of a binomial proportion,
    # 4 * sqrt(p(1-p)/n) = 4 * sqrt(0.985*0.015/200000) ~ 0.0011.
    tol = 4 * math.sqrt(exact * (1 - exact) / samples)
    assert abs(p - exact) <= tol
    # Reproducible for a fixed seed.
    assert p == prob_greater((5.0, 2.0), (6.0, 16.0), samples=samples, seed=1)
    # Value recorded from the run with seed 1 (computed, not fitted).
    assert 0.98 < p < 0.99


def test_mann_kendall_all_ties_series():
    # Five equal values: every pair has sgn 0 -> S = 0.
    # Tie term = 5*4*15 = 300; Var = (5*4*15 - 300)/18 = 0 -> Z = 0, p = 1.
    r = mann_kendall([1, 1, 1, 1, 1])
    assert r.s == 0
    assert r.var_s == 0.0
    assert r.z == 0.0
    assert r.p == 1.0
    assert r.sen_slope == 0.0


def test_mann_kendall_constant_float_series():
    # Same reasoning for a constant float series of length 8:
    # S = 0, Var = (8*7*21 - 8*7*21)/18 = 0, Z = 0, p = 1.
    r = mann_kendall([2.5] * 8)
    assert (r.s, r.var_s, r.z, r.p, r.sen_slope) == (0, 0.0, 0.0, 1.0, 0.0)


def test_mann_kendall_short_series():
    r = mann_kendall([3])
    assert (r.n, r.s, r.z, r.p) == (1, 0, 0.0, 1.0)


def test_wilson_interval_zero_of_ten():
    # z = 1.96, z^2 = 3.8416, n = 10, p_hat = 0
    # denom = 1 + 3.8416/10 = 1.38416
    # centre = (0 + 3.8416/20) / 1.38416 = 0.19208 / 1.38416 = 0.13877
    # half = 1.96 * sqrt(0 + 3.8416/400) / 1.38416
    #      = 1.96 * 0.098 / 1.38416 = 0.13877
    # interval = (0.0, 0.27754)
    lo, hi = wilson_interval(0, 10)
    assert lo == pytest.approx(0.0, abs=1e-9)
    assert hi == pytest.approx(0.27754, abs=1e-4)


def test_wilson_interval_ten_of_ten():
    # Symmetric to 0 of 10: (1 - 0.27754, 1) = (0.72246, 1.0)
    lo, hi = wilson_interval(10, 10)
    assert lo == pytest.approx(0.72246, abs=1e-4)
    assert hi == pytest.approx(1.0, abs=1e-9)
