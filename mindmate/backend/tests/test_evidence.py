import logging
from datetime import date

from app.reasoning.evidence import (
    TopicCues,
    build_evidence,
    coerce_evidence,
    emotion_days,
    extract_topics,
    topic_days,
)

CUES = TopicCues.load()
PROBS = {"joy": 0.02, "sadness": 0.8, "fear_anxiety": 0.1, "anger": 0.03, "neutral": 0.05}


def test_shipped_cues_load():
    assert CUES.version.startswith("pattern-topics-")
    assert "study" in CUES.topic_keys


def test_topics_per_language():
    assert extract_topics("My exam and my boss", "en", CUES) == ["study", "work"]
    assert extract_topics("imtihan ki wajah se neend nahi", "roman_ur", CUES) == [
        "sleep",
        "study",
    ]
    # roman_ur marker is not used for an English message
    assert extract_topics("kaam", "en", CUES) == []


def test_substring_is_not_a_match():
    assert extract_topics("the workshop was fine", "en", CUES) == []
    assert extract_topics("my dadaji called", "en", CUES) == []


def test_sorted_and_deterministic():
    text = "money, sleep, work, family"
    a = extract_topics(text, "en", CUES)
    assert a == sorted(a) == extract_topics(text, "en", CUES)


def test_no_model_gives_null_distribution_and_no_text():
    text = "my exam is stressing me out badly"
    item = build_evidence(text, "en", None, date(2026, 1, 1), message_id="m1", cues=CUES)
    assert item.emotion_probs is None
    assert item.topics == ["study"]
    assert text not in item.model_dump_json()
    assert item.topic_cues_version == CUES.version


def test_low_confidence_day_is_not_emotion_day():
    low = {"joy": 0.1, "sadness": 0.4, "fear_anxiety": 0.3, "anger": 0.1, "neutral": 0.1}
    d1, d2, d3 = date(2026, 1, 1), date(2026, 1, 2), date(2026, 1, 3)
    items = [
        build_evidence("x", "en", PROBS, d1, message_id="a", cues=CUES),
        build_evidence("x", "en", low, d2, message_id="b", cues=CUES),
        build_evidence("x", "en", None, d3, message_id="c", cues=CUES),
    ]
    assert emotion_days(items, "sadness", 0.55) == {d1}


def test_topic_days():
    d1, d2 = date(2026, 1, 1), date(2026, 1, 2)
    items = [
        build_evidence("exam", "en", None, d1, message_id="a", cues=CUES),
        build_evidence("hello", "en", None, d2, message_id="b", cues=CUES),
    ]
    assert topic_days(items, "study") == {d1}


def test_missing_or_invalid_cue_file_gives_no_topics(tmp_path):
    missing = TopicCues.load(tmp_path / "nope.yaml")
    assert missing.topic_keys == [] and missing.version == "unavailable"
    bad = tmp_path / "bad.yaml"
    bad.write_text("version: x\ntopics: {a: {label: {en: a}}}\n", encoding="utf-8")
    assert TopicCues.load(bad).topic_keys == []
    assert extract_topics("exam", "en", missing) == []


def test_coerce_evidence_types_repository_rows_and_skips_invalid_ones(caplog):
    item = build_evidence("exam", "en", PROBS, date(2026, 1, 1), message_id="a", cues=CUES)
    # A repository row is a plain dict; a day that is a string is still a valid day.
    row = {**item.model_dump(), "id": "e1", "message_id": "b", "day": "2026-01-02"}
    broken = {"message_id": "c", "day": "not-a-date", "topics": "exam"}

    with caplog.at_level(logging.WARNING, logger="app.reasoning.evidence"):
        out = coerce_evidence([item, row, broken])

    assert out[0] is item  # typed items pass through
    assert [i.message_id for i in out] == ["a", "b"]
    assert out[1].id == "e1" and out[1].day == date(2026, 1, 2)
    assert out[1].emotion_probs == PROBS
    assert "skipped 1 invalid evidence rows" in caplog.text
    assert "not-a-date" not in caplog.text  # only a count is logged
    assert coerce_evidence([]) == []
