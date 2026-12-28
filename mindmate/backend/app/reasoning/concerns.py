"""Concern ontology and alternative explanations: schemas and loaders.

Content lives in config/concerns.yaml and config/alternatives.yaml and is
human-reviewed. This module only validates and loads it. Ranking is added
separately. Strict loaders raise ValueError naming the problem; the
``*_or_none`` helpers log the file name only and return None.
"""

from __future__ import annotations

import logging
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from datetime import date
from pathlib import Path

import yaml
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.longitudinal.stats import credible_interval, dirichlet_means, dirichlet_posterior
from app.reasoning.evidence import EvidenceItem, emotion_days, topic_days
from app.reasoning.policy import PatternPolicy

logger = logging.getLogger(__name__)

_CONFIG_DIR = Path(__file__).resolve().parents[2] / "config"
LANGUAGES = ("en", "roman_ur")
MIN_ALTERNATIVES = 2
MAX_ALTERNATIVES = 3


class Concern(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    id: str = Field(min_length=1)
    labels: dict[str, str]
    topics: tuple[str, ...] = Field(min_length=1)


class ConcernOntology(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    version: str = Field(min_length=1)
    reviewed_by: str
    concerns: tuple[Concern, ...]

    def ids(self) -> list[str]:
        return [c.id for c in self.concerns]


class Alternative(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    text: str = Field(min_length=1)
    match_terms: tuple[str, ...] = Field(min_length=1)


class AlternativesFile(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    version: str = Field(min_length=1)
    reviewed_by: str
    # concern id -> language -> alternatives
    alternatives: dict[str, dict[str, tuple[Alternative, ...]]]

    def for_concern(self, concern_id: str, language: str) -> tuple[Alternative, ...]:
        return self.alternatives.get(concern_id, {}).get(language, ())


def _read(path: Path) -> dict:
    try:
        doc = yaml.safe_load(path.read_text(encoding="utf-8"))
    except (OSError, yaml.YAMLError) as exc:
        raise ValueError(f"{path.name}: cannot be read") from exc
    if not isinstance(doc, dict):
        raise ValueError(f"{path.name}: top level must be a mapping")
    return doc


def load_topic_keys(path: Path | None = None) -> frozenset[str]:
    """Read topic keys from pattern_topics.yaml (read-only)."""
    path = path or (_CONFIG_DIR / "pattern_topics.yaml")
    topics = _read(path).get("topics")
    if not isinstance(topics, dict) or not topics:
        raise ValueError(f"{path.name}: no topics defined")
    return frozenset(str(k) for k in topics)


def load_concern_ontology(
    path: Path | None = None, *, topic_keys: frozenset[str] | None = None
) -> ConcernOntology:
    """Load and validate the ontology; raise ValueError if invalid."""
    path = path or (_CONFIG_DIR / "concerns.yaml")
    doc = _read(path)
    raw = doc.get("concerns")
    if not isinstance(raw, dict) or not raw:
        raise ValueError(f"{path.name}: 'concerns' must be a non-empty mapping")
    concerns = []
    for cid, node in raw.items():
        if not isinstance(node, dict):
            raise ValueError(f"{path.name}: concern '{cid}' must be a mapping")
        labels = node.get("label")
        if not isinstance(labels, dict):
            raise ValueError(f"{path.name}: concern '{cid}' needs labels")
        for lang in LANGUAGES:
            if not str(labels.get(lang) or "").strip():
                raise ValueError(f"{path.name}: concern '{cid}' lacks a '{lang}' label")
        concerns.append(
            {"id": str(cid), "labels": {k: str(v) for k, v in labels.items()},
             "topics": node.get("topics")}
        )
    try:
        onto = ConcernOntology.model_validate(
            {
                "version": doc.get("version"),
                "reviewed_by": doc.get("reviewed_by", ""),
                "concerns": concerns,
            }
        )
    except ValidationError as exc:
        raise ValueError(f"{path.name}: schema invalid ({exc.error_count()} errors)") from exc
    known = topic_keys if topic_keys is not None else load_topic_keys()
    for c in onto.concerns:
        missing = [t for t in c.topics if t not in known]
        if missing:
            raise ValueError(f"{path.name}: concern '{c.id}' uses unknown topic {missing}")
    return onto


def load_alternatives(
    path: Path | None = None, *, concern_ids: list[str] | None = None
) -> AlternativesFile:
    """Load and validate alternatives; raise ValueError if invalid.

    ``concern_ids`` defaults to the shipped ontology's ids; every one needs
    2 to 3 alternatives in each language.
    """
    path = path or (_CONFIG_DIR / "alternatives.yaml")
    doc = _read(path)
    try:
        alts = AlternativesFile.model_validate(
            {
                "version": doc.get("version"),
                "reviewed_by": doc.get("reviewed_by", ""),
                "alternatives": doc.get("alternatives"),
            }
        )
    except ValidationError as exc:
        raise ValueError(f"{path.name}: schema invalid ({exc.error_count()} errors)") from exc
    ids = concern_ids if concern_ids is not None else load_concern_ontology().ids()
    for cid in ids:
        for lang in LANGUAGES:
            n = len(alts.for_concern(cid, lang))
            if not MIN_ALTERNATIVES <= n <= MAX_ALTERNATIVES:
                raise ValueError(
                    f"{path.name}: concern '{cid}' has {n} '{lang}' alternatives; "
                    f"need {MIN_ALTERNATIVES} to {MAX_ALTERNATIVES}"
                )
    return alts


DIFFICULT_EMOTIONS = ("sadness", "fear_anxiety", "anger")
_DEFAULT_CLARIFY = 0.55


@dataclass(frozen=True)
class RankedConcern:
    id: str
    count: int
    mean: float
    interval: tuple[float, float] | None  # only computed for the top two


@dataclass(frozen=True)
class ConcernResult:
    ranking: tuple[RankedConcern, ...]  # mean desc, ties by id
    ambiguous: bool
    total_days: int


def concern_counts(
    items: Iterable[EvidenceItem],
    ontology: ConcernOntology,
    thresholds: Mapping[str, float] | None = None,
) -> dict[str, int]:
    """N_c: days with a topic of concern c on a difficult-emotion day.

    A day is a difficult Emotion_Day when an item that day has a top emotion in
    sadness, fear_anxiety or anger at confidence >= thresholds["clarify"].
    """
    items = list(items)
    min_conf = float((thresholds or {}).get("clarify", _DEFAULT_CLARIFY))
    hard_days: set[date] = set()
    for emo in DIFFICULT_EMOTIONS:
        hard_days |= emotion_days(items, emo, min_conf)
    counts: dict[str, int] = {}
    for c in ontology.concerns:
        days: set[date] = set()
        for topic in c.topics:
            days |= topic_days(items, topic)
        counts[c.id] = len(days & hard_days)
    return counts


def rank_concerns(counts: Mapping[str, int], policy: PatternPolicy) -> ConcernResult:
    """Dirichlet(1 + N) ranking with intervals for the top two."""
    ids = sorted(counts)
    if not ids:
        return ConcernResult(ranking=(), ambiguous=True, total_days=0)
    alpha = dirichlet_posterior([counts[i] for i in ids])
    means = dirichlet_means(alpha)
    order = sorted(range(len(ids)), key=lambda k: (-means[k], ids[k]))
    intervals: dict[int, tuple[float, float]] = {
        k: credible_interval(
            alpha, k, level=policy.credible_level,
            samples=policy.mc_samples, seed=policy.seed,
        )
        for k in order[:2]
    }
    ranking = tuple(
        RankedConcern(ids[k], counts[ids[k]], means[k], intervals.get(k)) for k in order
    )
    total = sum(counts.values())
    overlap = False
    if len(order) >= 2:
        (lo1, hi1), (lo2, hi2) = intervals[order[0]], intervals[order[1]]
        overlap = lo1 <= hi2 and lo2 <= hi1
    return ConcernResult(
        ranking=ranking,
        ambiguous=overlap or total < policy.min_concern_days,
        total_days=total,
    )


def present_concerns(result: ConcernResult, ontology: ConcernOntology, language: str) -> list[str]:
    """Labels to show: one when clear, the top two when ambiguous, else none.

    When ambiguous, a single concern is never returned as the answer.
    """
    lang = language if language in LANGUAGES else "en"
    by_id = {c.id: c for c in ontology.concerns}
    seen = [r for r in result.ranking if r.count >= 1 and r.id in by_id]
    if result.ambiguous:
        chosen = seen[:2] if len(seen) >= 2 else []
    else:
        chosen = seen[:1]
    return [by_id[r.id].labels[lang] for r in chosen]


def load_concern_ontology_or_none(path: Path | None = None) -> ConcernOntology | None:
    try:
        return load_concern_ontology(path)
    except ValueError:
        logger.warning("concern ontology unavailable")
        return None


def load_alternatives_or_none(path: Path | None = None) -> AlternativesFile | None:
    try:
        return load_alternatives(path)
    except ValueError:
        logger.warning("alternatives unavailable")
        return None
