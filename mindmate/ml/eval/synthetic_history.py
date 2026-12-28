"""Seeded synthetic user histories for evaluating pattern detection (Phase C).

Emotion labels are set directly. No emotion model, no LLM, no message text.
Output is ``EvidenceItem`` objects, the shape ``detect_pattern_insights`` reads.

Synthetic data cannot measure real-user performance.
"""

from __future__ import annotations

import random
import sys
from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import date, timedelta
from pathlib import Path

_BACKEND = Path(__file__).resolve().parents[2] / "backend"
if str(_BACKEND) not in sys.path:
    sys.path.insert(0, str(_BACKEND))

from app.reasoning.evidence import EvidenceItem, TopicCues  # noqa: E402

LANGUAGES = ("en", "roman_ur")
DIFFICULT = ("sadness", "fear_anxiety", "anger")
LABELS = ("joy", "sadness", "fear_anxiety", "anger", "neutral")
# Base emotion mix, independent of topic. Used by every user on non-pattern messages.
BASE_WEIGHTS = {"joy": 0.25, "sadness": 0.10, "fear_anxiety": 0.10, "anger": 0.05, "neutral": 0.50}
START_DAY = date(2026, 1, 1)
MODEL_VERSION = "synthetic"


@dataclass(frozen=True)
class GeneratorConfig:
    seed: int = 20260101
    min_days: int = 60
    max_days: int = 90
    max_messages_per_day: int = 3
    topic_rate: float = 0.25  # per-message chance that a given topic appears
    injected_rate: float = 0.80  # P(emotion | topic message) for an injected pair
    top_prob: float = 0.80  # confidence of the labelled emotion (>= threshold.clarify)
    n_injected_pairs: int = 1


@dataclass(frozen=True)
class SyntheticUser:
    user_id: str
    language: str
    injected_pairs: tuple[tuple[str, str], ...]  # (topic, emotion); empty for controls
    items: tuple[EvidenceItem, ...] = field(repr=False)

    @property
    def is_control(self) -> bool:
        return not self.injected_pairs


def _probs(label: str, top: float) -> dict[str, float]:
    rest = (1.0 - top) / (len(LABELS) - 1)
    return {k: (top if k == label else rest) for k in LABELS}


def _draw_base(rng: random.Random) -> str:
    return rng.choices(list(BASE_WEIGHTS), weights=list(BASE_WEIGHTS.values()))[0]


def generate_user(
    index: int,
    language: str,
    *,
    injected: bool,
    config: GeneratorConfig | None = None,
    cues: TopicCues | None = None,
) -> SyntheticUser:
    """One synthetic user. Same (config.seed, index, language, injected) gives the same user."""
    if language not in LANGUAGES:
        raise ValueError(f"unsupported language: {language}")
    cfg = config or GeneratorConfig()
    cues = cues if cues is not None else TopicCues.load()
    topics = cues.topic_keys
    if not topics:
        raise ValueError("topic cues unavailable")
    kind = "inj" if injected else "ctl"
    rng = random.Random(f"{cfg.seed}:{language}:{kind}:{index}")

    pairs: list[tuple[str, str]] = []
    if injected:
        chosen = rng.sample(topics, k=min(cfg.n_injected_pairs, len(topics)))
        pairs = [(t, rng.choice(DIFFICULT)) for t in chosen]
    pair_map = dict(pairs)

    user_id = f"synthetic-{language}-{kind}-{index}"
    n_days = rng.randint(cfg.min_days, cfg.max_days)
    items: list[EvidenceItem] = []
    for d in range(n_days):
        day = START_DAY + timedelta(days=d)
        for m in range(rng.randint(0, cfg.max_messages_per_day)):
            present = sorted(t for t in topics if rng.random() < cfg.topic_rate)
            label = _draw_base(rng)
            for t in present:
                if t in pair_map and rng.random() < cfg.injected_rate:
                    label = pair_map[t]
                    break
            items.append(
                EvidenceItem(
                    message_id=f"{user_id}-d{d}-m{m}",
                    day=day,
                    language=language,
                    topics=present,
                    emotion_probs=_probs(label, cfg.top_prob),
                    topic_cues_version=cues.version,
                    model_version=MODEL_VERSION,
                )
            )
    return SyntheticUser(user_id, language, tuple(pairs), tuple(items))


def generate_cohort(
    language: str,
    n_injected: int,
    n_controls: int,
    config: GeneratorConfig | None = None,
    cues: TopicCues | None = None,
) -> list[SyntheticUser]:
    """Injected users first, then controls. Deterministic for a given config."""
    cfg = config or GeneratorConfig()
    cues = cues if cues is not None else TopicCues.load()
    users = [
        generate_user(i, language, injected=True, config=cfg, cues=cues)
        for i in range(n_injected)
    ]
    users += [
        generate_user(i, language, injected=False, config=cfg, cues=cues)
        for i in range(n_controls)
    ]
    return users


def emotion_rate(items: Sequence[EvidenceItem], topic: str, emotion: str) -> tuple[float, float]:
    """(P(emotion | topic message), P(emotion | non-topic message)); nan-free, 0.0 if empty."""
    def top(i: EvidenceItem) -> str:
        p = i.emotion_probs or {}
        return max(sorted(p), key=lambda k: p[k]) if p else ""

    on = [top(i) == emotion for i in items if topic in i.topics]
    off = [top(i) == emotion for i in items if topic not in i.topics]
    return (sum(on) / len(on) if on else 0.0, sum(off) / len(off) if off else 0.0)
