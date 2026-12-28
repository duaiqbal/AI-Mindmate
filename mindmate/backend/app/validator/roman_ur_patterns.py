"""Schema and loader for the human-authored Roman Urdu validator patterns.

The shipped file (config/validator_roman_ur.yaml) has empty lists and is
PENDING HUMAN REVIEW. This module only loads and compiles; it authors nothing.
Does not import from app.llm.
"""

from __future__ import annotations

import logging
import re
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

log = logging.getLogger(__name__)

CATEGORIES = ("diagnosis", "medication", "unstated_cause")
_DEFAULT_PATH = Path(__file__).resolve().parents[2] / "config" / "validator_roman_ur.yaml"


@dataclass(frozen=True)
class RomanUrPatterns:
    version: str = "unavailable"
    status: str = ""
    compiled: dict[str, list[re.Pattern[str]]] = field(default_factory=dict)

    @property
    def loaded(self) -> bool:
        """True only when at least one pattern is present."""
        return any(self.compiled.get(c) for c in CATEGORIES)

    def violations(self, text: str) -> list[str]:
        return [c for c in CATEGORIES if any(p.search(text) for p in self.compiled.get(c, []))]


def _compile(category: str, raw: Any) -> list[re.Pattern[str]]:
    if raw is None:
        return []
    if not isinstance(raw, list) or not all(isinstance(p, str) for p in raw):
        raise ValueError(f"validator_roman_ur: '{category}' must be a list of strings")
    out: list[re.Pattern[str]] = []
    for p in raw:
        try:
            out.append(re.compile(p, re.IGNORECASE | re.DOTALL))
        except re.error as exc:
            raise ValueError(f"invalid regex in '{category}': {p!r} ({exc})") from exc
    return out


def load_roman_ur_patterns(path: Path | None = None) -> RomanUrPatterns:
    """Load and compile the pattern file.

    A missing file gives an empty set (not loaded). A malformed schema or an
    invalid regex raises ValueError naming the problem.
    """
    path = path or _DEFAULT_PATH
    if not path.exists():
        log.warning("roman_ur validator patterns file missing: %s", path.name)
        return RomanUrPatterns()
    doc = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(doc, dict) or not isinstance(doc.get("version"), str):
        raise ValueError("validator_roman_ur: file must be a mapping with a string 'version'")
    compiled = {c: _compile(c, doc.get(c)) for c in CATEGORIES}
    return RomanUrPatterns(
        version=doc["version"], status=str(doc.get("status", "")), compiled=compiled
    )


@lru_cache(maxsize=1)
def default_patterns() -> RomanUrPatterns:
    return load_roman_ur_patterns()


def roman_ur_patterns_loaded() -> bool:
    """Value recorded as roman_ur_patterns_loaded in the reasoning trace."""
    return default_patterns().loaded
