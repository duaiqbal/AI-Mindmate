"""Pattern policy: versioned thresholds for recurrence, trend and concerns.

Loaded from config/pattern_policy.yaml. All values are placeholders until the
owner and supervisor approve them. A missing or invalid file yields None and
callers surface no insights.
"""

from __future__ import annotations

import logging
from pathlib import Path

import yaml
from pydantic import BaseModel, ConfigDict, Field, ValidationError

logger = logging.getLogger(__name__)

_CONFIG_DIR = Path(__file__).resolve().parents[2] / "config"


class Priors(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    primary: float = Field(gt=0)
    jeffreys: float = Field(gt=0)


class PatternPolicy(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    version: str = Field(min_length=1)
    pi_0: float = Field(gt=0, lt=1)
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
