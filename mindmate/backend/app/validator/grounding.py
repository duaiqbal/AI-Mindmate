"""Grounding checks: keep a reply inside what the ReasoningFrame allows.

Violations (none of them is a hard-rule violation; they trigger one
regeneration, then the template):
  * ungrounded_claim: a concern term from the ontology appears in the reply
    but is not in frame.allowed_claims.
  * missing_question: the frame requires a question and the reply does not
    end with one.
  * missing_alternative: a pattern question is offered and the reply mentions
    none of the frame alternatives' match terms.

No frame means no checks. This module imports nothing from app.llm.
"""

from __future__ import annotations

import re
from typing import TYPE_CHECKING

from app.reasoning.concerns import (
    AlternativesFile,
    ConcernOntology,
    load_alternatives_or_none,
    load_concern_ontology_or_none,
)

if TYPE_CHECKING:
    from app.reasoning.frame import ReasoningFrame

UNGROUNDED_CLAIM = "ungrounded_claim"
MISSING_QUESTION = "missing_question"
MISSING_ALTERNATIVE = "missing_alternative"

_QUESTION_MARKS = ("?", "\u061f")  # ASCII and Urdu question mark
_TRAILING = " \t\r\n\"'`)]}>\u201d\u2019\u00bb*_"


def _contains_term(text: str, term: str) -> bool:
    term = term.strip()
    if not term:
        return False
    return re.search(rf"(?<!\w){re.escape(term)}(?!\w)", text, re.IGNORECASE) is not None


def concern_terms(ontology: ConcernOntology | None, language: str) -> list[str]:
    """Every concern label for the language (empty if no ontology)."""
    if ontology is None:
        return []
    return [c.labels[language] for c in ontology.concerns if language in c.labels]


def ends_with_question(text: str) -> bool:
    return text.rstrip(_TRAILING).endswith(_QUESTION_MARKS)


def _alternative_terms(frame: ReasoningFrame, alternatives: AlternativesFile) -> list[str]:
    wanted = set(frame.alternatives)
    terms: list[str] = []
    for by_lang in alternatives.alternatives.values():
        for alt in by_lang.get(frame.language, ()):
            if alt.text in wanted:
                terms.extend(alt.match_terms)
    return terms


def check_grounding(
    text: str,
    frame: ReasoningFrame | None,
    *,
    ontology: ConcernOntology | None = None,
    alternatives: AlternativesFile | None = None,
) -> list[str]:
    """Return grounding violation names for the reply (empty without a frame).

    ``ontology`` and ``alternatives`` default to the shipped config files.
    """
    if frame is None:
        return []
    violations: list[str] = []

    onto = ontology if ontology is not None else load_concern_ontology_or_none()
    allowed = {a.strip().lower() for a in frame.allowed_claims}
    for term in concern_terms(onto, frame.language):
        if term.strip().lower() not in allowed and _contains_term(text, term):
            violations.append(UNGROUNDED_CLAIM)
            break

    if frame.must_end_with_question and not ends_with_question(text):
        violations.append(MISSING_QUESTION)

    if frame.pattern_question and frame.alternatives:
        alts = alternatives if alternatives is not None else load_alternatives_or_none()
        terms = _alternative_terms(frame, alts) if alts is not None else []
        if terms and not any(_contains_term(text, t) for t in terms):
            violations.append(MISSING_ALTERNATIVE)
    return violations
