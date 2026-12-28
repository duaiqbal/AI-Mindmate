"""Pattern policy loader (Phase C task 1.2)."""

from pathlib import Path

import pytest
import yaml

from app.reasoning import PatternPolicy, load_policy
from app.reasoning import policy as policy_module

_SHIPPED = Path(policy_module.__file__).resolve().parents[2] / "config" / "pattern_policy.yaml"


def _doc() -> dict:
    return yaml.safe_load(_SHIPPED.read_text(encoding="utf-8"))


def _write(tmp_path: Path, doc: dict) -> Path:
    p = tmp_path / "policy.yaml"
    p.write_text(yaml.safe_dump(doc), encoding="utf-8")
    return p


def test_shipped_file_loads_with_placeholder_values():
    p = load_policy()
    assert isinstance(p, PatternPolicy)
    # 0.2.0 (task 5.5): message-level counts and a Bonferroni-style correction.
    # Every other value is the 0.1.0 value (checked against the recorded 0.1.0
    # file in test_insights_unit_multiplicity.py).
    assert p.version == "pattern-policy-0.2.0"
    assert p.unit == "message"
    assert p.multiplicity == "bonferroni"
    assert p.pi_0 == 0.90
    assert p.min_topic_days == 3
    assert p.min_span_days == 14
    assert p.mk_min_n == 7
    assert p.mk_alpha == 0.05
    assert p.priors.primary == 1.0
    assert p.priors.jeffreys == 0.5
    assert p.mc_samples >= 1000


def test_shipped_file_marks_values_as_placeholder():
    assert "PLACEHOLDER" in _SHIPPED.read_text(encoding="utf-8")


def test_missing_file_returns_none(tmp_path):
    assert load_policy(tmp_path / "nope.yaml") is None


def test_invalid_yaml_returns_none(tmp_path):
    p = tmp_path / "bad.yaml"
    p.write_text("a: [unclosed", encoding="utf-8")
    assert load_policy(p) is None


@pytest.mark.parametrize(
    ("key", "value"),
    [
        ("pi_0", 0),
        ("pi_0", 1),
        ("pi_0", 1.5),
        ("min_topic_days", 0),
        ("min_span_days", -1),
        ("min_non_topic_days", -1),
        ("mk_min_n", 3),
        ("mk_alpha", 0),
        ("mk_alpha", 1),
        ("mc_samples", 999),
        ("credible_level", 0),
        ("credible_level", 1),
        ("observation_max_chars", 0),
        ("version", ""),
        ("unit", "days"),
        ("unit", "Message"),
        ("unit", None),
        ("multiplicity", "holm"),
        ("multiplicity", "Bonferroni"),
        ("multiplicity", None),
    ],
)
def test_out_of_range_value_rejected(tmp_path, key, value):
    doc = _doc()
    doc[key] = value
    assert load_policy(_write(tmp_path, doc)) is None


def test_non_positive_prior_rejected(tmp_path):
    doc = _doc()
    doc["priors"]["jeffreys"] = 0
    assert load_policy(_write(tmp_path, doc)) is None


@pytest.mark.parametrize("key", ["pi_0", "unit", "multiplicity"])
def test_missing_key_rejected(tmp_path, key):
    doc = _doc()
    del doc[key]
    assert load_policy(_write(tmp_path, doc)) is None


def test_0_1_0_file_without_unit_and_multiplicity_rejected(tmp_path):
    # Fails safe: an old file gives no insights instead of day counts without
    # a correction.
    doc = _doc()
    del doc["unit"], doc["multiplicity"]
    doc["version"] = "pattern-policy-0.1.0"
    assert load_policy(_write(tmp_path, doc)) is None


@pytest.mark.parametrize("unit", ["day", "message"])
@pytest.mark.parametrize("multiplicity", ["none", "bonferroni"])
def test_every_unit_and_multiplicity_accepted(tmp_path, unit, multiplicity):
    doc = _doc()
    doc.update(unit=unit, multiplicity=multiplicity)
    p = load_policy(_write(tmp_path, doc))
    assert p is not None
    assert (p.unit, p.multiplicity) == (unit, multiplicity)


def test_boundary_values_accepted(tmp_path):
    doc = _doc()
    doc.update(min_topic_days=1, min_span_days=0, mk_min_n=4, mc_samples=1000)
    p = load_policy(_write(tmp_path, doc))
    assert p is not None
    assert p.mk_min_n == 4
