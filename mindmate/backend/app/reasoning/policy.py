"""Pattern policy: versioned thresholds for recurrence, trend and concerns.

Loaded from config/pattern_policy.yaml. All values are placeholders until the
owner and supervisor approve them. A missing or invalid file yields None and
callers surface no insights.

``unit`` and ``multiplicity`` are required: a file without them (a 0.1.0 file,
for example) is invalid, so it gives no insights instead of silently counting
days without a correction.
"""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, ValidationError

logger = logging.getLogger(__name__)

_CONFIG_DIR = Path(__file__).resolve().parents[2] / "config"

# What the recurrence posterior counts: Topic_Days against the user's other
# days, or Topic_Messages against the user's other messages.
Unit = Literal["day", "message"]
# Threshold for both Pi values: pi_0 ("none") or 1 - (1 - pi_0) / m
# ("bonferroni"), m = the history's (topic, emotion) pairs that pass the
# spread gates.
Multiplicity = Literal["none", "bonferroni"]


class Priors(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    primary: float = Field(gt=0)
    jeffreys: float = Field(gt=0)


class PatternPolicy(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    version: str = Field(min_length=1)
    pi_0: float = Field(gt=0, lt=1)
    unit: Unit
    multiplicity: Multiplicity
    min_topic_days: int = Field(ge=1)
    min_span_days: int = Field(ge=0)
    min_non_topic_days: int = Field(ge=0)
    require_prior_robust: bool
    priors: Priors
    mk_min_n: int = Field(ge=4)
    mk_alpha: float = Field(gt=0, lt=1)
    mk_window_days: int = Field(ge=1)
    min_concern_days: int = Field(ge=0)
    credible_level: float = Field(gt=0, lt=1)
    mc_samples: int = Field(ge=1000)
    seed: int
    observation_max_chars: int = Field(ge=1)


def load_policy(path: Path | None = None) -> PatternPolicy | None:
    """Load and validate the policy; None if missing or invalid."""
    path = path or (_CONFIG_DIR / "pattern_policy.yaml")
    try:
        doc = yaml.safe_load(path.read_text(encoding="utf-8"))
        return PatternPolicy.model_validate(doc)
    except (OSError, yaml.YAMLError, ValidationError):
        logger.warning("pattern policy unavailable: %s", path.name)
        return None
