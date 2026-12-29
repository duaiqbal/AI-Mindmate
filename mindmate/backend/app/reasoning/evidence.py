"""S2 evidence: per-message topics + calibrated emotion distribution.

An ``EvidenceItem`` is derived data only. It never holds the message text.
Topic extraction is deterministic: word-boundary match, sorted output.
"""

from __future__ import annotations

import logging
import re
from collections.abc import Iterable, Mapping
from datetime import date
from pathlib import Path
from typing import Any

import yaml
from pydantic import BaseModel, ValidationError

log = logging.getLogger(__name__)

_CONFIG = Path(__file__).resolve().parents[2] / "config" / "pattern_topics.yaml"
_LANGS = ("en", "roman_ur")
UNAVAILABLE = "unavailable"


class _Label(BaseModel):
    en: str
    roman_ur: str


class _Markers(BaseModel):
    en: list[str]
    roman_ur: list[str]


class _Topic(BaseModel):
    label: _Label
    markers: _Markers


class _CuesDoc(BaseModel):
    version: str
    reviewed_by: str = ""
    topics: dict[str, _Topic]


class TopicCues(BaseModel):
    """Validated topic cues. An empty instance means 'no topics'."""

    version: str = UNAVAILABLE
    markers: dict[str, dict[str, list[str]]] = {}  # topic -> lang -> markers
    labels: dict[str, dict[str, str]] = {}  # topic -> lang -> label

    @classmethod
    def empty(cls) -> TopicCues:
        return cls()

    @classmethod
    def load(cls, path: Path | None = None) -> TopicCues:
        """Load and validate; on any failure log the file name and return empty."""
        p = path or _CONFIG
        try:
            raw = yaml.safe_load(p.read_text(encoding="utf-8"))
            doc = _CuesDoc.model_validate(raw)
        except (OSError, yaml.YAMLError, ValidationError, ValueError, TypeError):
            log.warning("topic cues unavailable: %s", p.name)
            return cls.empty()
        return cls(
            version=doc.version,
            markers={
                k: {lang: [m.lower() for m in getattr(t.markers, lang)] for lang in _LANGS}
                for k, t in doc.topics.items()
            },
            labels={
                k: {lang: getattr(t.label, lang) for lang in _LANGS}
                for k, t in doc.topics.items()
            },
        )

    @property
    def topic_keys(self) -> list[str]:
        return sorted(self.markers)


class EvidenceItem(BaseModel):
    id: str | None = None
    message_id: str
    day: date
    language: str
    topics: list[str]
    emotion_probs: dict[str, float] | None = None
    topic_cues_version: str
    model_version: str | None = None


def _has(text: str, marker: str) -> bool:
    return re.search(rf"(?<!\w){re.escape(marker)}(?!\w)", text) is not None


def extract_topics(text: str, language: str, cues: TopicCues) -> list[str]:
    """Sorted topic keys whose markers (for ``language``) occur as whole words."""
    lang = language if language in _LANGS else "en"
    low = text.lower()
    found = {
        topic
        for topic, by_lang in cues.markers.items()
        if any(_has(low, m) for m in by_lang.get(lang, []) if m)
    }
    return sorted(found)


def build_evidence(
    text: str,
    language: str,
    emotion_probs: dict[str, float] | None,
    day: date,
    *,
    message_id: str,
    cues: TopicCues | None = None,
    model_version: str | None = None,
) -> EvidenceItem:
    """Build an evidence item. The text is used for extraction only, not stored."""
    cues = cues if cues is not None else TopicCues.load()
    return EvidenceItem(
        message_id=message_id,
        day=day,
        language=language,
        topics=extract_topics(text, language, cues),
        emotion_probs=dict(emotion_probs) if emotion_probs else None,
        topic_cues_version=cues.version,
        model_version=model_version,
    )


def coerce_evidence(rows: Iterable[EvidenceItem | Mapping[str, Any]]) -> list[EvidenceItem]:
    """Typed evidence items; invalid rows are skipped and only counted in the log."""
    items: list[EvidenceItem] = []
    skipped = 0
    for row in rows:
        if isinstance(row, EvidenceItem):
            items.append(row)
            continue
        try:
            items.append(EvidenceItem.model_validate(dict(row)))
        except (TypeError, ValueError):  # pydantic's ValidationError is a ValueError
            skipped += 1
    if skipped:
        log.warning("skipped %d invalid evidence rows", skipped)
    return items


def topic_days(items: Iterable[EvidenceItem], topic: str) -> set[date]:
    return {i.day for i in items if topic in i.topics}


def emotion_days(
    items: Iterable[EvidenceItem], emotion: str, min_conf: float
) -> set[date]:
    """Days with an item whose top emotion is ``emotion`` at confidence >= min_conf."""
    days: set[date] = set()
    for i in items:
        probs = i.emotion_probs
        if not probs:
            continue
        top = max(sorted(probs), key=lambda k: probs[k])
        if top == emotion and probs[top] >= min_conf:
            days.add(i.day)
    return days
