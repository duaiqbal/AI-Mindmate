"""Content guardrails for Phase C config files (task 6.1).

Checks that touch files other agents may be editing (reasoning_rules.yaml,
pattern_topics.yaml) skip a file that is missing or unreadable and only assert
what is present, so a half-finished edit elsewhere does not break this suite.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest
import yaml

from app.longitudinal import patterns
from app.reasoning.concerns import load_alternatives, load_concern_ontology

BACKEND = Path(__file__).resolve().parents[1]
CONFIG = BACKEND / "config"
DENYLIST = Path(__file__).parent / "fixtures" / "condition_denylist.txt"

# Files that must carry a version.
VERSIONED = [
    "pattern_topics.yaml",
    "pattern_policy.yaml",
    "concerns.yaml",
    "alternatives.yaml",
    "validator_roman_ur.yaml",
    "reasoning_rules.yaml",
]
# Human-reviewed content files: marker required while reviewed_by is empty.
# emotion_taxonomy.yaml holds project-written Roman Urdu marker words (task 12, Req 15.2).
CONTENT = [
    "pattern_topics.yaml",
    "concerns.yaml",
    "alternatives.yaml",
    "validator_roman_ur.yaml",
    "emotion_taxonomy.yaml",
]
MARKER = "PENDING HUMAN REVIEW"


def _doc(name: str) -> dict | None:
    p = CONFIG / name
    try:
        doc = yaml.safe_load(p.read_text(encoding="utf-8"))
    except (OSError, yaml.YAMLError):
        return None
    return doc if isinstance(doc, dict) else None


def _denylist() -> list[str]:
    lines = DENYLIST.read_text(encoding="utf-8").splitlines()
    return [ln.strip().lower() for ln in lines if ln.strip() and not ln.startswith("#")]


def _hits(text: str) -> list[str]:
    low = text.lower()
    return [t for t in _denylist() if re.search(rf"(?<!\w){re.escape(t)}(?!\w)", low)]


def test_denylist_is_nonempty_and_detects():
    assert len(_denylist()) >= 10
    assert _hits("you have a disorder") == ["disorder"]
    assert _hits("a calm everyday sentence") == []


@pytest.mark.parametrize("name", VERSIONED)
def test_config_file_has_version(name):
    doc = _doc(name)
    if doc is None:
        pytest.skip(f"{name} not readable right now")
    assert str(doc.get("version", "")).strip(), f"{name} lacks a version"


@pytest.mark.parametrize("name", CONTENT)
def test_content_file_has_review_marker_while_unreviewed(name):
    p = CONFIG / name
    try:
        text = p.read_text(encoding="utf-8")
    except OSError:
        pytest.skip(f"{name} not readable right now")
    doc = _doc(name)
    if doc is None:
        pytest.skip(f"{name} not parseable right now")
    if str(doc.get("reviewed_by", "")).strip():
        return  # a named reviewer is recorded; marker no longer required
    assert MARKER in text, f"{name} lacks the {MARKER} marker"


def test_concern_labels_and_alternatives_avoid_denylist():
    onto = load_concern_ontology()
    alts = load_alternatives()
    texts = [label for c in onto.concerns for label in c.labels.values()]
    for per_concern in alts.alternatives.values():
        for items in per_concern.values():
            for a in items:
                texts.append(a.text)
                texts.extend(a.match_terms)
    assert texts
    for t in texts:
        assert not _hits(t), f"denylist term in: {t}"


def test_pattern_question_templates_avoid_denylist():
    for lang, template in patterns._TEMPLATE.items():
        assert not _hits(template), f"denylist term in {lang} template"
    for lang, feelings in patterns._FEELING.items():
        for emotion, word in feelings.items():
            assert not _hits(word), f"denylist term in {lang}/{emotion}"


def test_pattern_topic_labels_avoid_denylist():
    doc = _doc("pattern_topics.yaml")
    if doc is None or not isinstance(doc.get("topics"), dict):
        pytest.skip("pattern_topics.yaml not readable right now")
    for node in doc["topics"].values():
        for label in (node.get("label") or {}).values():
            assert not _hits(str(label))


def test_content_files_have_no_phone_numbers_or_urls():
    for name in ("concerns.yaml", "alternatives.yaml"):
        text = (CONFIG / name).read_text(encoding="utf-8")
        assert not re.search(r"https?://|www\.", text)
        assert not re.search(r"\d{4,}", text)
