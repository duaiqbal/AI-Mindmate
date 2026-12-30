"""Request/response models for the v1 API (Pydantic)."""

from __future__ import annotations

from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints, field_validator

from app.api.crisis import CrisisResourceOut
from app.chat.acts import VALID_ACTS
from app.emotion import LABELS, LANGUAGES


# ---- Mood ----
class MoodCreate(BaseModel):
    mood: int = Field(ge=1, le=5, description="1 (very low) .. 5 (very good)")
    note: str | None = Field(default=None, max_length=1000)


class MoodEntry(BaseModel):
    id: str
    mood: int
    note: str | None = None
    created_at: datetime


class MoodEntryList(BaseModel):
    items: list[MoodEntry]


class TrendPoint(BaseModel):
    day: str  # ISO date (YYYY-MM-DD)
    average_mood: float
    count: int


class TrendResultOut(BaseModel):
    """Mann-Kendall label for the daily mood series over the pattern policy's window.

    ``rising`` or ``falling`` needs at least ``mk_min_n`` daily values and
    ``p < mk_alpha``; anything else is ``not_enough_evidence``. A higher mood value is
    better (decision 0006), so ``rising`` means improving mood.
    """

    label: Literal["rising", "falling", "not_enough_evidence"]
    n: int  # daily values in the window
    s: int  # Mann-Kendall S
    z: float
    p: float  # two-sided
    sen_slope: float  # mood points per logged day
    policy_version: str  # "unavailable" when the pattern policy cannot be loaded
    # Policy limits, so clients never hard-code them; None when the policy is unavailable.
    min_n: int | None = None  # mk_min_n
    alpha: float | None = None  # mk_alpha
    window_days: int | None = None  # mk_window_days


class MoodTrends(BaseModel):
    window_days: int
    points: list[TrendPoint]
    # Computed over the policy's own window, whatever ``window_days`` is.
    trend: TrendResultOut | None = None


# ---- Memory ----
class MemoryItem(BaseModel):
    id: str
    content: str
    created_at: datetime
    updated_at: datetime


class MemoryUpdate(BaseModel):
    content: str = Field(min_length=1, max_length=2000)


class MemoryList(BaseModel):
    items: list[MemoryItem]


# ---- Consent ----
class ConsentCreate(BaseModel):
    consent_type: str = Field(min_length=1, max_length=100)


class ConsentRecord(BaseModel):
    id: str
    consent_type: str
    granted_at: datetime
    revoked_at: datetime | None = None

# ---- Chat ----
class HistoryTurn(BaseModel):
    """A past turn (user or assistant) sent back by the client.

    History is untrusted. ``language``, ``emotion`` and ``act`` are coerced to
    allowed values; they only influence wording, never safety.
    """

    role: Literal["user", "assistant"] = "user"
    text: str = Field(min_length=1, max_length=4000)
    emotion: str | None = None
    language: str = "en"
    # Dialogue act the server returned for this assistant reply (cooldown).
    act: str | None = None

    @field_validator("language", mode="before")
    @classmethod
    def _valid_language(cls, v: object) -> str:
        return v if isinstance(v, str) and v in LANGUAGES else "en"

    @field_validator("emotion", mode="before")
    @classmethod
    def _valid_emotion(cls, v: object) -> str | None:
        return v if isinstance(v, str) and v in LABELS else None

    @field_validator("act", mode="before")
    @classmethod
    def _valid_act(cls, v: object) -> str | None:
        return v if isinstance(v, str) and v in VALID_ACTS else None


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[HistoryTurn] = Field(default_factory=list, max_length=200)
    # Insight keys the user said were wrong; they are never shown again.
    dismissed_insights: list[str] = Field(default_factory=list, max_length=100)
    # Continue a stored conversation; omitted => a new one is created.
    conversation_id: str | None = Field(default=None, max_length=64)


class InsightOut(BaseModel):
    """A hedged, correctable observation, with the user's own words as proof."""

    key: str
    question: str
    evidence: list[str]


class CrisisOut(BaseModel):
    """Crisis payload: the fixed text without resource lines, plus the resources."""

    message: str
    resources: list[CrisisResourceOut]


class ChatResponse(BaseModel):
    reply: str
    language: str
    strategy: str
    emotion: str | None = None
    confidence: float
    is_crisis: bool
    used_fallback: bool
    nuances: list[str] = []
    insights: list[InsightOut] = []
    dialogue_act: str | None = None
    conversation_id: str | None = None
    crisis: CrisisOut | None = None


# ---- Opener ----
class OpenerRequest(BaseModel):
    language: Literal["en", "roman_ur"]
    recent_topics: list[Annotated[str, StringConstraints(max_length=100)]] = Field(
        default_factory=list, max_length=20
    )
    seed_index: int | None = Field(default=None, ge=0)


class OpenerResponse(BaseModel):
    opener: str | None
    language: str
    seeds_version: str
    source: Literal["seed", "none"]


# ---- Insights (the Insights page) ----
class InsightEvidenceOut(BaseModel):
    """One of the user's own messages behind an insight."""

    day: date  # UTC calendar day of the message
    snippet: str  # the user's own words, shortened


class InsightPiOut(BaseModel):
    """P(feeling is more likely with the topic than without), for two priors."""

    primary: float
    jeffreys: float


class InsightDetailOut(BaseModel):
    """A hedged, correctable observation with its evidence.

    ``question`` and the snippets are the only free text. ``topic`` is a
    configured topic key and ``emotion`` one of the difficult feelings.
    """

    key: str  # "<topic>:<emotion>"; what a correction refers to
    topic: str
    emotion: str
    question: str
    pi: InsightPiOut
    n_topic_days: int  # days the topic came up
    evidence: list[InsightEvidenceOut]  # oldest first; never empty


class InsightListResponse(BaseModel):
    insights: list[InsightDetailOut]
    policy_version: str  # "unavailable" when the pattern policy cannot be loaded


class InsightCorrectionRequest(BaseModel):
    """Body of a correction. Optional: no reason is asked for or stored."""

    status: Literal["rejected"] = "rejected"


class InsightCorrectionResponse(BaseModel):
    key: str
    status: Literal["rejected"]
