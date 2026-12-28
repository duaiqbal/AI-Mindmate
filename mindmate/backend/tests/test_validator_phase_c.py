"""Phase C validator extensions: DOTALL, Roman Urdu pattern loader, independence."""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from app.validator import output_validator as ov
from app.validator.output_validator import validate_reply
from app.validator.roman_ur_patterns import (
    RomanUrPatterns,
    load_roman_ur_patterns,
    roman_ur_patterns_loaded,
)

FIXTURES = Path(__file__).parent / "fixtures"
APP_DIR = Path(__file__).resolve().parents[1] / "app"


def test_version_bumped():
    assert ov.VALIDATOR_VERSION == "output-validator-0.2.0"
    assert validate_reply("hello").validator_version == "output-validator-0.2.0"


def test_newline_split_violation_detected():
    r = validate_reply("You have\nsome kind of\ndepression.")
    assert not r.ok
    assert "diagnosis" in r.violations
    assert r.hard_violation


def test_clean_reply_has_no_hard_violation():
    r = validate_reply("How are you feeling right now?")
    assert r.ok and not r.hard_violation


def test_language_default_matches_english_behavior():
    assert validate_reply("You have depression.").violations == validate_reply(
        "You have depression.", language="en"
    ).violations


def test_fixture_pattern_file_loads_and_matches():
    pats = load_roman_ur_patterns(FIXTURES / "validator_roman_ur_fixture.yaml")
    assert isinstance(pats, RomanUrPatterns)
    assert pats.version == "fixture-0.0.1"
    assert pats.loaded is True
    assert pats.violations("fixturediag\nand then zzdiag") == ["diagnosis"]
    assert pats.violations("fixturecause here") == ["unstated_cause"]
    assert pats.violations("nothing relevant") == []


def test_fixture_patterns_applied_only_for_roman_ur(monkeypatch):
    pats = load_roman_ur_patterns(FIXTURES / "validator_roman_ur_fixture.yaml")
    monkeypatch.setattr(ov, "_roman_ur_patterns", lambda: pats)
    r = validate_reply("fixturecause here", language="roman_ur")
    assert not r.ok and "unstated_cause" in r.violations
    assert r.roman_ur_patterns_loaded is True
    assert validate_reply("fixturecause here", language="en").ok


def test_invalid_regex_raises_naming_pattern():
    with pytest.raises(ValueError, match=re.escape("(unclosed")):
        load_roman_ur_patterns(FIXTURES / "validator_roman_ur_bad_regex.yaml")


def test_shipped_file_is_empty_and_not_loaded():
    pats = load_roman_ur_patterns()
    assert pats.status == "PENDING HUMAN REVIEW"
    assert pats.loaded is False
    assert roman_ur_patterns_loaded() is False
    r = validate_reply("Aap kaise hain?", language="roman_ur")
    assert r.ok and r.roman_ur_patterns_loaded is False


def test_shipped_file_has_review_marker():
    text = (Path(__file__).resolve().parents[1] / "config" / "validator_roman_ur.yaml").read_text(
        encoding="utf-8"
    )
    assert text.lstrip().startswith("# PENDING HUMAN REVIEW")


def test_missing_file_is_empty_not_error(tmp_path):
    pats = load_roman_ur_patterns(tmp_path / "nope.yaml")
    assert pats.loaded is False


def test_validator_package_does_not_import_llm():
    pattern = re.compile(r"^\s*(?:from|import)\s+app\.llm\b", re.MULTILINE)
    for py in (APP_DIR / "validator").rglob("*.py"):
        assert not pattern.search(py.read_text(encoding="utf-8")), py
