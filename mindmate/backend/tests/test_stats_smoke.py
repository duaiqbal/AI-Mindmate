from app.longitudinal.stats import (
    beta_posterior,
    mann_kendall,
    prob_greater,
    wilson_interval,
)


def test_plan_example():
    r = mann_kendall([4, 3, 3, 2, 2, 3, 2])
    assert r.s == -11
    assert r.var_s == 37
    assert round(r.z, 2) == -1.64
    assert abs(r.p - 0.10) < 0.005


def test_short_series():
    for x in ([], [5]):
        r = mann_kendall(x)
        assert (r.s, r.var_s, r.z, r.p, r.sen_slope) == (0, 0.0, 0.0, 1.0, 0.0)


def test_all_ties():
    r = mann_kendall([3, 3, 3, 3])
    assert r.s == 0 and r.var_s == 0.0 and r.z == 0.0 and r.p == 1.0


def test_posterior_and_pi_reproducible():
    assert beta_posterior(4, 5, 1.0) == (5.0, 2.0)
    a = prob_greater((5, 2), (6, 16), samples=500, seed=1)
    assert a == prob_greater((5, 2), (6, 16), samples=500, seed=1)
    assert 0.0 <= a <= 1.0


def test_wilson_bounds():
    assert wilson_interval(0, 0) == (0.0, 1.0)
    lo, hi = wilson_interval(3, 10)
    assert 0.0 <= lo <= 0.3 <= hi <= 1.0
