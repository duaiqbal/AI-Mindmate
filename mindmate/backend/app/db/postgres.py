"""Postgres-backed repository that applies Row Level Security.

Every call opens its own connection and transaction, then:

1. ``SET LOCAL ROLE authenticated`` drops privileges (a superuser or the table
   owner would bypass RLS), and
2. sets ``request.jwt.claim.sub`` / ``request.jwt.claims`` with
   ``set_config(..., true)`` so ``auth.uid()`` returns the caller.

Queries are parameterised and also filter by ``user_id`` (defence in depth on
top of the RLS policies). ``user_id`` must already be verified by the auth
layer; it is validated as a UUID here before it reaches SQL.

Pooling is future work: one short-lived connection per operation is simple
and correct for a single process. ``psycopg_pool`` is not a dependency.

``audit_log`` has no client delete policy, so ``delete_all`` skips it.
"""

from __future__ import annotations

import json
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, date, datetime
from typing import Any

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from app.db.repository import ANALYSIS_VERSION_FIELDS, attach_acts

_MOOD_COLS = "id::text as id, mood, note, created_at"
_MEMORY_COLS = "id::text as id, content, created_at, updated_at"
_CONSENT_COLS = "id::text as id, consent_type, granted_at, revoked_at"
_MESSAGE_COLS = (
    "id::text as id, conversation_id::text as conversation_id, role, content, "
    "language, created_at"
)
_ANALYSIS_COLS = (
    "id::text as id, message_id::text as message_id, emotion_label, confidence, "
    "strategy, lexicon_version, threshold_version, rule_table_version, "
    "model_version, dialogue_act, provenance, reasoning_trace, created_at"
)
_EVIDENCE_COLS = (
    "id::text as id, message_id::text as message_id, day, language, topics, "
    "emotion_probs, topic_cues_version, model_version, created_at"
)
_CORRECTION_COLS = "id::text as id, insight_key, status, created_at"

# Child tables first so each DELETE's rowcount is the rows actually removed
# (deleting a parent first would cascade silently and under-count).
_DELETE_ORDER = (
    ("evidence_items", "user_id"),
    ("insight_corrections", "user_id"),
    ("analyses", "user_id"),
    ("messages", "user_id"),
    ("conversations", "user_id"),
    ("consents", "user_id"),
    ("mood_logs", "user_id"),
    ("memory_items", "user_id"),
    ("profiles", "id"),  # profiles.id is the auth user id
)


def _valid_user_id(user_id: str) -> str:
    try:
        return str(uuid.UUID(str(user_id)))
    except (ValueError, AttributeError, TypeError):
        raise ValueError("user_id must be a UUID") from None


def _valid_item_id(item_id: str) -> str | None:
    try:
        return str(uuid.UUID(str(item_id)))
    except (ValueError, AttributeError, TypeError):
        return None  # cannot match any row


class PostgresRepository:
    """Implements the ``Repository`` protocol on Postgres with RLS context."""

    def __init__(self, dsn: str) -> None:
        self._dsn = dsn

    @contextmanager
    def _session(self, user_id: str) -> Iterator[psycopg.Cursor]:
        uid = _valid_user_id(user_id)
        claims = json.dumps({"sub": uid, "role": "authenticated"})
        with psycopg.connect(self._dsn, row_factory=dict_row) as conn:
            with conn.transaction():
                cur = conn.cursor()
                cur.execute("SET LOCAL ROLE authenticated")
                cur.execute(
                    "select set_config('request.jwt.claim.sub', %s, true), "
                    "set_config('request.jwt.claims', %s, true)",
                    (uid, claims),
                )
                yield cur

    # --- mood ---
    def add_mood(self, user_id: str, mood: int, note: str | None) -> dict:
        uid = _valid_user_id(user_id)
        with self._session(uid) as cur:
            cur.execute(
                f"insert into mood_logs (user_id, mood, note) values (%s, %s, %s) "
                f"returning {_MOOD_COLS}",
                (uid, mood, note),
            )
            return cur.fetchone()

    def list_moods(self, user_id: str, since: datetime) -> list[dict]:
        uid = _valid_user_id(user_id)
        with self._session(uid) as cur:
            cur.execute(
                f"select {_MOOD_COLS} from mood_logs "
                "where user_id = %s and created_at >= %s order by created_at, id",
                (uid, since),
            )
            return cur.fetchall()

    # --- memory ---
    def add_memory(self, user_id: str, content: str) -> dict:
        uid = _valid_user_id(user_id)
        with self._session(uid) as cur:
            cur.execute(
                f"insert into memory_items (user_id, content) values (%s, %s) "
                f"returning {_MEMORY_COLS}",
                (uid, content),
            )
            return cur.fetchone()

    def list_memory(self, user_id: str) -> list[dict]:
        uid = _valid_user_id(user_id)
        with self._session(uid) as cur:
            cur.execute(
                f"select {_MEMORY_COLS} from memory_items "
                "where user_id = %s order by created_at, id",
                (uid,),
            )
            return cur.fetchall()

    def update_memory(self, user_id: str, item_id: str, content: str) -> dict | None:
        uid = _valid_user_id(user_id)
        iid = _valid_item_id(item_id)
        if iid is None:
            return None
        with self._session(uid) as cur:
            cur.execute(
                "update memory_items set content = %s, updated_at = now() "
                f"where id = %s and user_id = %s returning {_MEMORY_COLS}",
                (content, iid, uid),
            )
            return cur.fetchone()

    def delete_memory(self, user_id: str, item_id: str) -> bool:
        uid = _valid_user_id(user_id)
        iid = _valid_item_id(item_id)
        if iid is None:
            return False
        with self._session(uid) as cur:
            cur.execute(
                "delete from memory_items where id = %s and user_id = %s",
                (iid, uid),
            )
            return cur.rowcount > 0

    # --- consent ---
    def add_consent(self, user_id: str, consent_type: str) -> dict:
        uid = _valid_user_id(user_id)
        with self._session(uid) as cur:
            cur.execute(
                f"insert into consents (user_id, consent_type) values (%s, %s) "
                f"returning {_CONSENT_COLS}",
                (uid, consent_type),
            )
            return cur.fetchone()

    def list_consents(self, user_id: str) -> list[dict]:
        uid = _valid_user_id(user_id)
        with self._session(uid) as cur:
            cur.execute(
                f"select {_CONSENT_COLS} from consents "
                "where user_id = %s order by granted_at, id",
                (uid,),
            )
            return cur.fetchall()

    def has_consent(self, user_id: str, consent_type: str) -> bool:
        """True when the latest record of this type is not revoked."""
        uid = _valid_user_id(user_id)
        with self._session(uid) as cur:
            cur.execute(
                "select revoked_at is null as granted from consents "
                "where user_id = %s and consent_type = %s "
                "order by granted_at desc, id limit 1",
                (uid, consent_type),
            )
            row = cur.fetchone()
            return bool(row and row["granted"])

    # --- chat storage ---
    def get_or_create_conversation(
        self, user_id: str, conversation_id: str | None
    ) -> str | None:
        uid = _valid_user_id(user_id)
        with self._session(uid) as cur:
            if conversation_id is None:
                cur.execute(
                    "insert into conversations (user_id) values (%s) returning id::text as id",
                    (uid,),
                )
                return cur.fetchone()["id"]
            cid = _valid_item_id(conversation_id)
            if cid is None:
                return None
            cur.execute(
                "select id::text as id from conversations where id = %s and user_id = %s",
                (cid, uid),
            )
            row = cur.fetchone()
            return row["id"] if row else None

    def add_message(
        self,
        user_id: str,
        conversation_id: str,
        role: str,
        content: str,
        language: str | None,
    ) -> dict:
        uid = _valid_user_id(user_id)
        cid = _valid_item_id(conversation_id)
        if cid is None:
            raise LookupError("conversation not found")
        with self._session(uid) as cur:
            # The EXISTS guard stops a message being filed under someone
            # else's conversation (RLS alone only checks messages.user_id).
            cur.execute(
                "insert into messages (user_id, conversation_id, role, content, "
                "language, created_at) "
                "select %s, %s, %s, %s, %s, clock_timestamp() "
                "where exists (select 1 from conversations where id = %s and user_id = %s) "
                f"returning {_MESSAGE_COLS}",
                (uid, cid, role, content, language, cid, uid),
            )
            row = cur.fetchone()
            if row is None:
                raise LookupError("conversation not found")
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
        uid = _valid_user_id(user_id)
        mid = _valid_item_id(message_id)
        if mid is None:
            raise LookupError("message not found")
        versions = [provenance.get(name) for name in ANALYSIS_VERSION_FIELDS]
        with self._session(uid) as cur:
            cur.execute(
                "insert into analyses (user_id, message_id, emotion_label, confidence, "
                "strategy, lexicon_version, threshold_version, rule_table_version, "
                "model_version, dialogue_act, provenance, reasoning_trace) "
                "select %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s "
                "where exists (select 1 from messages where id = %s and user_id = %s) "
                f"returning {_ANALYSIS_COLS}",
                (
                    uid,
                    mid,
                    emotion_label,
                    confidence,
                    strategy,
                    *versions,
                    dialogue_act,
                    Jsonb(provenance),
                    None if reasoning_trace is None else Jsonb(reasoning_trace),
                    mid,
                    uid,
                ),
            )
            row = cur.fetchone()
            if row is None:
                raise LookupError("message not found")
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
        """Store derived evidence for one message (never the message text).

        One item per message: a second call replaces the first.
        """
        uid = _valid_user_id(user_id)
        mid = _valid_item_id(message_id)
        if mid is None:
            raise LookupError("message not found")
        with self._session(uid) as cur:
            # The EXISTS guard means a conflict can only hit the caller's own row.
            cur.execute(
                "insert into evidence_items (user_id, message_id, day, language, "
                "topics, emotion_probs, topic_cues_version, model_version, created_at) "
                "select %s, %s, %s, %s, %s, %s, %s, %s, clock_timestamp() "
                "where exists (select 1 from messages where id = %s and user_id = %s) "
                "on conflict (message_id) do update set "
                "id = gen_random_uuid(), day = excluded.day, "
                "language = excluded.language, topics = excluded.topics, "
                "emotion_probs = excluded.emotion_probs, "
                "topic_cues_version = excluded.topic_cues_version, "
                "model_version = excluded.model_version, "
                "created_at = excluded.created_at "
                f"returning {_EVIDENCE_COLS}",
                (
                    uid,
                    mid,
                    day,
                    language,
                    list(topics),
                    None if emotion_probs is None else Jsonb(emotion_probs),
                    topic_cues_version,
                    model_version,
                    mid,
                    uid,
                ),
            )
            row = cur.fetchone()
            if row is None:
                raise LookupError("message not found")
            return row

    def list_evidence(
        self, user_id: str, since: date | None = None, limit: int = 2000
    ) -> list[dict]:
        """The most recent ``limit`` items from ``since``, oldest first."""
        uid = _valid_user_id(user_id)
        if limit <= 0:
            return []
        with self._session(uid) as cur:
            cur.execute(
                f"select {_EVIDENCE_COLS} from ("
                "select * from evidence_items where user_id = %s "
                "and (%s::date is null or day >= %s::date) "
                "order by day desc, created_at desc, id desc limit %s"
                ") e order by day, created_at, id",
                (uid, since, since, limit),
            )
            return cur.fetchall()

    def list_message_snippets(
        self, user_id: str, message_ids: list[str]
    ) -> dict[str, str]:
        uid = _valid_user_id(user_id)
        ids = [i for i in (_valid_item_id(m) for m in message_ids) if i is not None]
        if not ids:
            return {}
        with self._session(uid) as cur:
            cur.execute(
                "select id::text as id, content from messages "
                "where user_id = %s and id = any(%s::uuid[])",
                (uid, ids),
            )
            return {r["id"]: r["content"] for r in cur.fetchall()}

    def upsert_insight_correction(
        self, user_id: str, insight_key: str, status: str
    ) -> dict:
        uid = _valid_user_id(user_id)
        with self._session(uid) as cur:
            cur.execute(
                "insert into insight_corrections (user_id, insight_key, status) "
                "values (%s, %s, %s) "
                "on conflict (user_id, insight_key) do update set status = excluded.status "
                f"returning {_CORRECTION_COLS}",
                (uid, insight_key, status),
            )
            return cur.fetchone()

    def list_insight_corrections(self, user_id: str) -> list[dict]:
        uid = _valid_user_id(user_id)
        with self._session(uid) as cur:
            cur.execute(
                f"select {_CORRECTION_COLS} from insight_corrections "
                "where user_id = %s order by created_at, id",
                (uid,),
            )
            return cur.fetchall()

    def list_recent_turns(
        self, user_id: str, conversation_id: str, limit: int
    ) -> list[dict]:
        uid = _valid_user_id(user_id)
        cid = _valid_item_id(conversation_id)
        if cid is None:
            return []
        with self._session(uid) as cur:
            cur.execute(
                "select m.role, m.content, m.language, "
                "a.emotion_label, a.dialogue_act "
                "from messages m left join analyses a "
                "on a.message_id = m.id and a.user_id = m.user_id "
                "where m.user_id = %s and m.conversation_id = %s "
                "order by m.created_at desc, m.id desc limit %s",
                (uid, cid, limit),
            )
            rows = cur.fetchall()
        rows.reverse()
        return attach_acts(rows)

    # --- data rights ---
    def export_all(self, user_id: str) -> dict:
        uid = _valid_user_id(user_id)
        with self._session(uid) as cur:  # one transaction: a consistent snapshot
            cur.execute(
                "select id::text as id, display_name, locale, created_at, updated_at "
                "from profiles where id = %s",
                (uid,),
            )
            profile = cur.fetchone()
            cur.execute(
                f"select {_CONSENT_COLS} from consents where user_id = %s "
                "order by granted_at, id",
                (uid,),
            )
            consents = cur.fetchall()
            cur.execute(
                "select id::text as id, title, created_at from conversations "
                "where user_id = %s order by created_at, id",
                (uid,),
            )
            conversations = cur.fetchall()
            cur.execute(
                f"select {_MESSAGE_COLS} from messages where user_id = %s "
                "order by created_at, id",
                (uid,),
            )
            messages = cur.fetchall()
            cur.execute(
                f"select {_ANALYSIS_COLS} from analyses where user_id = %s "
                "order by created_at, id",
                (uid,),
            )
            analyses = cur.fetchall()
            cur.execute(
                f"select {_MOOD_COLS} from mood_logs where user_id = %s "
                "order by created_at, id",
                (uid,),
            )
            moods = cur.fetchall()
            cur.execute(
                f"select {_MEMORY_COLS} from memory_items where user_id = %s "
                "order by created_at, id",
                (uid,),
            )
            memory = cur.fetchall()
            cur.execute(
                f"select {_EVIDENCE_COLS} from evidence_items where user_id = %s "
                "order by created_at, id",
                (uid,),
            )
            evidence_items = cur.fetchall()
            cur.execute(
                f"select {_CORRECTION_COLS} from insight_corrections "
                "where user_id = %s order by created_at, id",
                (uid,),
            )
            insight_corrections = cur.fetchall()
            exported_at = datetime.now(UTC)
        return {
            "user_id": uid,
            "exported_at": exported_at,
            "profile": profile,
            "consents": consents,
            "conversations": conversations,
            "messages": messages,
            "analyses": analyses,
            "moods": moods,
            "memory": memory,
            "evidence_items": evidence_items,
            "insight_corrections": insight_corrections,
        }

    def delete_all(self, user_id: str) -> int:
        uid = _valid_user_id(user_id)
        total = 0
        with self._session(uid) as cur:
            for table, col in _DELETE_ORDER:  # fixed whitelist, not user input
                cur.execute(f"delete from {table} where {col} = %s", (uid,))
                total += cur.rowcount
        return total

    # --- crisis resources (public, not user-scoped) ---

    def list_active_resources(self) -> list[dict]:
        """Return all active crisis resources. No RLS context needed (public data)."""
        with psycopg.connect(self._dsn, row_factory=dict_row) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "select id::text as id, name, phone, url, notes, "
                    "country_code, language "
                    "from crisis_resources "
                    "where is_active = true "
                    "order by country_code nulls last, name"
                )
                return cur.fetchall()
