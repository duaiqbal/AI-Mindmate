"""Data-access protocol + an in-memory implementation for tests.

The API layer depends on this protocol, not on Supabase directly. The real
SupabaseRepository (added when live keys exist) will verify the user JWT and
query with the user's token so RLS applies. The in-memory repo lets us test
business logic and endpoint behaviour deterministically.
"""

from __future__ import annotations

import uuid
from collections import defaultdict
from datetime import UTC, date, datetime
from typing import Any, Protocol


def _now() -> datetime:
    return datetime.now(UTC)


def _new_id() -> str:
    return str(uuid.uuid4())


# Version columns copied from the provenance dict into analyses columns.
ANALYSIS_VERSION_FIELDS = (
    "lexicon_version",
    "threshold_version",
    "rule_table_version",
    "model_version",
)


def attach_acts(rows: list[dict]) -> list[dict]:
    """Turn stored message rows into turn dicts for the chat pipeline.

    ``rows`` are oldest-first dicts with role, content, language,
    emotion_label and dialogue_act (from the analysis of a user message). The
    act chosen for a user message is the act of the assistant reply that
    follows it, so it is moved onto that reply as ``act``.
    """
    turns: list[dict] = []
    pending_act: str | None = None
    for r in rows:
        is_user = r["role"] == "user"
        if is_user:
            pending_act = r.get("dialogue_act")
        turns.append(
            {
                "role": r["role"],
                "text": r["content"],
                "language": r.get("language") or "en",
                "emotion": r.get("emotion_label") if is_user else None,
                "act": None if is_user else pending_act,
            }
        )
        if not is_user:
            pending_act = None
    return turns


class Repository(Protocol):
    """Per-user data access. Every method is scoped to ``user_id``."""

    def add_mood(self, user_id: str, mood: int, note: str | None) -> dict: ...
    def list_moods(self, user_id: str, since: datetime) -> list[dict]: ...
    def list_memory(self, user_id: str) -> list[dict]: ...
    def update_memory(self, user_id: str, item_id: str, content: str) -> dict | None: ...
    def delete_memory(self, user_id: str, item_id: str) -> bool: ...
    def add_memory(self, user_id: str, content: str) -> dict: ...
    def add_consent(self, user_id: str, consent_type: str) -> dict: ...
    def list_consents(self, user_id: str) -> list[dict]: ...
    def has_consent(self, user_id: str, consent_type: str) -> bool: ...
    def get_or_create_conversation(
        self, user_id: str, conversation_id: str | None
    ) -> str | None: ...
    def add_message(
        self,
        user_id: str,
        conversation_id: str,
        role: str,
        content: str,
        language: str | None,
    ) -> dict: ...
    def add_analysis(
        self,
        user_id: str,
        message_id: str,
        *,
        emotion_label: str | None,
        confidence: float | None,
        strategy: str | None,
        dialogue_act: str | None,
        provenance: dict[str, Any],
        reasoning_trace: dict | None = None,
    ) -> dict: ...
    def add_evidence(
        self,
        user_id: str,
        message_id: str,
        *,
        day: date,
        language: str | None,
        topics: list[str],
        emotion_probs: dict[str, float] | None,
        topic_cues_version: str,
        model_version: str | None,
    ) -> dict: ...
    def list_evidence(
        self, user_id: str, since: date | None = None, limit: int = 2000
    ) -> list[dict]: ...
    def list_message_snippets(
        self, user_id: str, message_ids: list[str]
    ) -> dict[str, str]: ...
    def upsert_insight_correction(
        self, user_id: str, insight_key: str, status: str
    ) -> dict: ...
    def list_insight_corrections(self, user_id: str) -> list[dict]: ...
    def list_recent_turns(
        self, user_id: str, conversation_id: str, limit: int
    ) -> list[dict]: ...
    def export_all(self, user_id: str) -> dict: ...
    def delete_all(self, user_id: str) -> int: ...
    def list_active_resources(self) -> list[dict]: ...


class InMemoryRepository:
    """Dict-backed repo that mimics per-user isolation (like RLS would)."""

    def __init__(self) -> None:
        self._moods: dict[str, list[dict]] = defaultdict(list)
        self._memory: dict[str, list[dict]] = defaultdict(list)
        self._consents: dict[str, list[dict]] = defaultdict(list)
        self._conversations: dict[str, list[dict]] = defaultdict(list)
        self._messages: dict[str, list[dict]] = defaultdict(list)
        self._analyses: dict[str, list[dict]] = defaultdict(list)
        self._evidence: dict[str, list[dict]] = defaultdict(list)
        self._corrections: dict[str, list[dict]] = defaultdict(list)
        self._crisis_resources: list[dict] = []

    def add_mood(self, user_id: str, mood: int, note: str | None) -> dict:
        row = {"id": _new_id(), "mood": mood, "note": note, "created_at": _now()}
        self._moods[user_id].append(row)
        return row

    def list_moods(self, user_id: str, since: datetime) -> list[dict]:
        return [m for m in self._moods[user_id] if m["created_at"] >= since]

    def add_memory(self, user_id: str, content: str) -> dict:
        now = _now()
        row = {"id": _new_id(), "content": content, "created_at": now, "updated_at": now}
        self._memory[user_id].append(row)
        return row

    def list_memory(self, user_id: str) -> list[dict]:
        return list(self._memory[user_id])

    def update_memory(self, user_id: str, item_id: str, content: str) -> dict | None:
        for row in self._memory[user_id]:
            if row["id"] == item_id:
                row["content"] = content
                row["updated_at"] = _now()
                return row
        return None

    def delete_memory(self, user_id: str, item_id: str) -> bool:
        items = self._memory[user_id]
        for i, row in enumerate(items):
            if row["id"] == item_id:
                del items[i]
                return True
        return False

    def add_consent(self, user_id: str, consent_type: str) -> dict:
        row = {
            "id": _new_id(),
            "consent_type": consent_type,
            "granted_at": _now(),
            "revoked_at": None,
        }
        self._consents[user_id].append(row)
        return row

    def list_consents(self, user_id: str) -> list[dict]:
        return list(self._consents[user_id])

    def has_consent(self, user_id: str, consent_type: str) -> bool:
        """True when the latest record of this type is not revoked."""
        rows = [c for c in self._consents[user_id] if c["consent_type"] == consent_type]
        return bool(rows) and rows[-1]["revoked_at"] is None

    def get_or_create_conversation(
        self, user_id: str, conversation_id: str | None
    ) -> str | None:
        if conversation_id is None:
            row = {"id": _new_id(), "title": None, "created_at": _now()}
            self._conversations[user_id].append(row)
            return row["id"]
        if any(c["id"] == conversation_id for c in self._conversations[user_id]):
            return conversation_id
        return None  # unknown or someone else's: indistinguishable

    def add_message(
        self,
        user_id: str,
        conversation_id: str,
        role: str,
        content: str,
        language: str | None,
    ) -> dict:
        if not any(c["id"] == conversation_id for c in self._conversations[user_id]):
            raise LookupError("conversation not found")
        row = {
            "id": _new_id(),
            "conversation_id": conversation_id,
            "role": role,
            "content": content,
            "language": language,
            "created_at": _now(),
        }
        self._messages[user_id].append(row)
        return row

    def add_analysis(
        self,
        user_id: str,
        message_id: str,
        *,
        emotion_label: str | None,
        confidence: float | None,
        strategy: str | None,
        dialogue_act: str | None,
        provenance: dict[str, Any],
        reasoning_trace: dict | None = None,
    ) -> dict:
        if not any(m["id"] == message_id for m in self._messages[user_id]):
            raise LookupError("message not found")
        row = {
            "id": _new_id(),
            "message_id": message_id,
            "emotion_label": emotion_label,
            "confidence": confidence,
            "strategy": strategy,
            "dialogue_act": dialogue_act,
            "provenance": dict(provenance),
            "reasoning_trace": None if reasoning_trace is None else dict(reasoning_trace),
            "created_at": _now(),
        }
        for name in ANALYSIS_VERSION_FIELDS:
            row[name] = provenance.get(name)
        self._analyses[user_id].append(row)
        return row

    def add_evidence(
        self,
        user_id: str,
        message_id: str,
        *,
        day: date,
        language: str | None,
        topics: list[str],
        emotion_probs: dict[str, float] | None,
        topic_cues_version: str,
        model_version: str | None,
    ) -> dict:
        """Store derived evidence for one message (never the message text)."""
        if not any(m["id"] == message_id for m in self._messages[user_id]):
            raise LookupError("message not found")
        row = {
            "id": _new_id(),
            "message_id": message_id,
            "day": day,
            "language": language,
            "topics": list(topics),
            "emotion_probs": None if emotion_probs is None else dict(emotion_probs),
            "topic_cues_version": topic_cues_version,
            "model_version": model_version,
            "created_at": _now(),
        }
        # One evidence item per message (unique message_id): replace.
        items = self._evidence[user_id]
        items[:] = [r for r in items if r["message_id"] != message_id]
        items.append(row)
        return row

    def list_evidence(
        self, user_id: str, since: date | None = None, limit: int = 2000
    ) -> list[dict]:
        """The most recent ``limit`` items from ``since``, oldest first."""
        rows = [r for r in self._evidence[user_id] if since is None or r["day"] >= since]
        rows.sort(key=lambda r: (r["day"], r["created_at"]))
        return [dict(r) for r in rows[-limit:]] if limit > 0 else []

    def list_message_snippets(
        self, user_id: str, message_ids: list[str]
    ) -> dict[str, str]:
        wanted = set(message_ids)
        return {
            m["id"]: m["content"] for m in self._messages[user_id] if m["id"] in wanted
        }

    def upsert_insight_correction(
        self, user_id: str, insight_key: str, status: str
    ) -> dict:
        for row in self._corrections[user_id]:
            if row["insight_key"] == insight_key:
                row["status"] = status
                return dict(row)
        row = {
            "id": _new_id(),
            "insight_key": insight_key,
            "status": status,
            "created_at": _now(),
        }
        self._corrections[user_id].append(row)
        return dict(row)

    def list_insight_corrections(self, user_id: str) -> list[dict]:
        return [dict(r) for r in self._corrections[user_id]]

    def list_recent_turns(
        self, user_id: str, conversation_id: str, limit: int
    ) -> list[dict]:
        msgs = [
            m for m in self._messages[user_id] if m["conversation_id"] == conversation_id
        ][-limit:]
        by_msg = {a["message_id"]: a for a in self._analyses[user_id]}
        rows = []
        for m in msgs:
            a = by_msg.get(m["id"], {})
            rows.append(
                {
                    **m,
                    "emotion_label": a.get("emotion_label"),
                    "dialogue_act": a.get("dialogue_act"),
                }
            )
        return attach_acts(rows)

    def export_all(self, user_id: str) -> dict:
        """Return all of a user's data as a portable dict (data-rights)."""
        return {
            "user_id": user_id,
            "exported_at": _now(),
            "profile": None,  # the in-memory repo has no profile rows
            "consents": [dict(r) for r in self._consents[user_id]],
            "conversations": [dict(r) for r in self._conversations[user_id]],
            "messages": [dict(r) for r in self._messages[user_id]],
            "analyses": [dict(r) for r in self._analyses[user_id]],
            "moods": [dict(r) for r in self._moods[user_id]],
            "memory": [dict(r) for r in self._memory[user_id]],
            "evidence_items": [dict(r) for r in self._evidence[user_id]],
            "insight_corrections": [dict(r) for r in self._corrections[user_id]],
        }

    def delete_all(self, user_id: str) -> int:
        """Delete all of a user's data; return the number of rows removed."""
        count = 0
        for store in (
            self._evidence,
            self._corrections,
            self._analyses,
            self._messages,
            self._conversations,
            self._consents,
            self._moods,
            self._memory,
        ):
            count += len(store.get(user_id, ()))
            store.pop(user_id, None)
        return count

    # --- crisis resources (public, not user-scoped) ---

    def add_crisis_resource(self, resource: dict) -> None:
        """Test helper: insert a resource dict directly into the store."""
        self._crisis_resources.append(dict(resource))

    def list_active_resources(self) -> list[dict]:
        """Return all resources where is_active is truthy."""
        return [dict(r) for r in self._crisis_resources if r.get("is_active")]