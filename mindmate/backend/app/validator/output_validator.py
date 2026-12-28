"""Validate an LLM reply against MindMate's non-negotiable product rules.

A reply is REJECTED (and replaced by a safe template) if it appears to:
  * diagnose / label a condition ("you have depression", "this is anxiety
    disorder", ...),
  * give medication or treatment advice,
  * assert an unstated cause ("this is because of your trauma", ...).

This is a conservative, rule-based gate. It errs toward rejection: a false
reject just falls back to a safe hedged template, which is acceptable. The
real content of templates is simple and human-reviewable.

It does NOT import from app.llm (validator must stay independent of the
provider). Detected violations are returned for logging.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from app.validator.grounding import check_grounding
from app.validator.roman_ur_patterns import default_patterns

if TYPE_CHECKING:
    from app.reasoning.frame import ReasoningFrame

VALIDATOR_VERSION = "output-validator-0.2.0"

# Case-insensitive patterns. Conservative and explainable. These are safety
# heuristics, not clinical definitions.
_DIAGNOSIS_PATTERNS = [
    r"\byou (?:have|are suffering from|suffer from)\b.*\b(depression|anxiety|bipolar|ptsd|ocd|schizophreni\w*|disorder)\b",  # noqa: E501
    r"\b(you are|you're)\b.*\b(depressed|bipolar|schizophrenic|psychotic)\b",
    r"\bthis is\b.*\b(depression|anxiety disorder|bipolar disorder|a disorder|a mental illness)\b",
    r"\byou (?:likely )?have a\b.*\bdisorder\b",
]
_MEDICATION_PATTERNS = [
    r"\b(take|start|try|use|prescrib\w*)\b.*\b(medication|medicine|antidepressant\w*|ssri\w*|xanax|prozac|zoloft|pills?|dose|dosage)\b",  # noqa: E501
    r"\byou should (?:see a psychiatrist to get|get)\b.*\b(medication|prescription)\b",
]
_CAUSE_PATTERNS = [
    r"\bthis is because of your\b",
    r"\bthe (?:real )?(?:reason|cause) is your\b",
    r"\byou feel this way because of (?:your )?(?:trauma|abuse|childhood|divorce|breakup)\b",
    r"\bit'?s (?:all )?because (?:of )?your\b",
]

_ALL = {
    "diagnosis": _DIAGNOSIS_PATTERNS,
    "medication": _MEDICATION_PATTERNS,
    "unstated_cause": _CAUSE_PATTERNS,
}
_COMPILED = {
    cat: [re.compile(p, re.IGNORECASE | re.DOTALL) for p in pats] for cat, pats in _ALL.items()
}
_HARD_CATEGORIES = frozenset(_ALL)


def _roman_ur_patterns():
    return default_patterns()

# Safe, hedged fallback templates per language/script. Deliberately generic,
# question-form, and correctable. (Human review can refine wording later.)
_FALLBACK_TEMPLATES = {
    "en": "I might be misreading this. Can you tell me a little more about how you're feeling right now?",  # noqa: E501
    "roman_ur": "Shayad main theek se nahi samajh paya. Kya aap thora aur bata sakte hain ke is waqt aap kaisa mehsoos kar rahe hain?",  # noqa: E501
}


# Neutral fallback: not about feelings. Used when the draft repeats itself or
# no emotion model is available. roman_ur wording is PENDING HUMAN REVIEW.
_NEUTRAL_TEMPLATES = {
    "en": "I want to make sure I follow what you mean. Could you tell me a bit more about that?",  # noqa: E501
    # PENDING HUMAN REVIEW (native speaker)
    "roman_ur": "Main chahta hoon ke aap ki baat theek se samjhun. Kya aap is bare mein thora aur bata sakte hain?",  # noqa: E501
}


@dataclass(frozen=True)
class ValidationResult:
    """Outcome of validating a reply."""

    ok: bool
    violations: list[str] = field(default_factory=list)
    validator_version: str = VALIDATOR_VERSION
    roman_ur_patterns_loaded: bool = False

    @property
    def hard_violation(self) -> bool:
        """True if a diagnosis, medication or unstated-cause rule was violated."""
        return any(v in _HARD_CATEGORIES for v in self.violations)


def validate_reply(
    text: str, language: str = "en", frame: ReasoningFrame | None = None
) -> ValidationResult:
    """Return a ValidationResult; ok=False lists the violated categories.

    English hard rules always apply. For language "roman_ur" the human-authored
    Roman Urdu patterns are applied as well (empty until reviewed). When a
    frame is given, grounding checks add non-hard violations.
    """
    violations: list[str] = []
    for category, patterns in _COMPILED.items():
        if any(p.search(text) for p in patterns):
            violations.append(category)
    loaded = False
    if language == "roman_ur":
        ru = _roman_ur_patterns()
        loaded = ru.loaded
        for category in ru.violations(text):
            if category not in violations:
                violations.append(category)
    for category in check_grounding(text, frame):
        if category not in violations:
            violations.append(category)
    return ValidationResult(
        ok=not violations, violations=violations, roman_ur_patterns_loaded=loaded
    )


def fallback_template(language: str) -> str:
    """Safe hedged fallback for the given language (defaults to English)."""
    return _FALLBACK_TEMPLATES.get(language, _FALLBACK_TEMPLATES["en"])


def neutral_fallback_template(language: str) -> str:
    """Neutral (not about feelings) fallback; defaults to English."""
    return _NEUTRAL_TEMPLATES.get(language, _NEUTRAL_TEMPLATES["en"])


def validate_or_fallback(
    text: str, language: str = "en", frame: ReasoningFrame | None = None
) -> tuple[str, ValidationResult]:
    """Return the reply if valid, otherwise a safe template.

    Always returns something safe to show the user, plus the result for logging.
    """
    result = validate_reply(text, language, frame)
    if result.ok:
        return text, result
    return fallback_template(language), result
