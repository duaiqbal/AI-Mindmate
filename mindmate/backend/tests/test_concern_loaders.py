"""Loaders for the concern ontology and alternatives (task 6.1)."""

from __future__ import annotations

from pathlib import Path

import pytest

from app.reasoning.concerns import (
    load_alternatives,
    load_alternatives_or_none,
    load_concern_ontology,
    load_concern_ontology_or_none,
    load_topic_keys,
)

TOPICS = frozenset({"study", "work"})


def _write(tmp_path: Path, name: str, text: str) -> Path:
    p = tmp_path / name
    p.write_text(text, encoding="utf-8")
    return p


GOOD_CONCERNS = """
version: "c-1"
reviewed_by: ""
concerns:
  a:
    label: {en: A label, roman_ur: A urdu}
    topics: [study]
"""


def _alts(n_en: int, n_ur: int, terms: str = "[x]") -> str:
    def block(n: int) -> str:
        return "".join(f'      - text: "t{i}"\n        match_terms: {terms}\n' for i in range(n))

    return (
        'version: "a-1"\nreviewed_by: ""\nalternatives:\n  a:\n'
        f"    en:\n{block(n_en) or '      []'}\n    roman_ur:\n{block(n_ur) or '      []'}\n"
    )


def test_shipped_files_load():
    onto = load_concern_ontology()
    alts = load_alternatives()
    assert len(onto.concerns) >= 5
    assert onto.version and alts.version
    for c in onto.concerns:
        for lang in ("en", "roman_ur"):
            assert 2 <= len(alts.for_concern(c.id, lang)) <= 3
            assert all(a.match_terms for a in alts.for_concern(c.id, lang))


def test_shipped_topics_exist_in_cues():
    keys = load_topic_keys()
    for c in load_concern_ontology().concerns:
        assert set(c.topics) <= keys


def test_good_fixture_accepted(tmp_path):
    onto = load_concern_ontology(_write(tmp_path, "c.yaml", GOOD_CONCERNS), topic_keys=TOPICS)
    assert onto.ids() == ["a"]


def test_unknown_topic_rejected(tmp_path):
    bad = GOOD_CONCERNS.replace("[study]", "[nope]")
    with pytest.raises(ValueError, match="unknown topic"):
        load_concern_ontology(_write(tmp_path, "c.yaml", bad), topic_keys=TOPICS)


def test_missing_label_rejected(tmp_path):
    bad = GOOD_CONCERNS.replace(", roman_ur: A urdu", "")
    with pytest.raises(ValueError, match="roman_ur"):
        load_concern_ontology(_write(tmp_path, "c.yaml", bad), topic_keys=TOPICS)


def test_missing_version_rejected(tmp_path):
    bad = GOOD_CONCERNS.replace('version: "c-1"\n', "")
    with pytest.raises(ValueError):
        load_concern_ontology(_write(tmp_path, "c.yaml", bad), topic_keys=TOPICS)


def test_empty_topics_rejected(tmp_path):
    bad = GOOD_CONCERNS.replace("[study]", "[]")
    with pytest.raises(ValueError):
        load_concern_ontology(_write(tmp_path, "c.yaml", bad), topic_keys=TOPICS)


@pytest.mark.parametrize(("n_en", "n_ur"), [(2, 2), (3, 2), (2, 3), (3, 3)])
def test_alternative_counts_accepted(tmp_path, n_en, n_ur):
    p = _write(tmp_path, "a.yaml", _alts(n_en, n_ur))
    assert load_alternatives(p, concern_ids=["a"]).version == "a-1"


@pytest.mark.parametrize(("n_en", "n_ur"), [(1, 2), (2, 1), (4, 2), (2, 4), (0, 2)])
def test_alternative_counts_rejected(tmp_path, n_en, n_ur):
    p = _write(tmp_path, "a.yaml", _alts(n_en, n_ur))
    with pytest.raises(ValueError, match="alternatives"):
        load_alternatives(p, concern_ids=["a"])


def test_missing_concern_in_alternatives_rejected(tmp_path):
    p = _write(tmp_path, "a.yaml", _alts(2, 2))
    with pytest.raises(ValueError):
        load_alternatives(p, concern_ids=["a", "b"])


def test_empty_match_terms_rejected(tmp_path):
    p = _write(tmp_path, "a.yaml", _alts(2, 2, terms="[]"))
    with pytest.raises(ValueError):
        load_alternatives(p, concern_ids=["a"])


def test_or_none_helpers(tmp_path):
    assert load_concern_ontology_or_none(tmp_path / "missing.yaml") is None
    assert load_alternatives_or_none(tmp_path / "missing.yaml") is None
    assert load_concern_ontology_or_none() is not None
