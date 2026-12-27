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
from datetime import datetime

import psycopg
from psycopg.rows import dict_row

_MOOD_COLS = "id::text as id, mood, note, created_at"
_MEMORY_COLS = "id::text as id, content, created_at, updated_at"
_CONSENT_COLS = "id::text as id, consent_type, granted_at, revoked_at"

# Child tables first so each DELETE's rowcount is the rows actually removed
# (deleting a parent first would cascade silently and under-count).
_DELETE_ORDER = (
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

    # --- data rights ---
    def export_all(self, user_id: str) -> dict:
        uid = _valid_user_id(user_id)
        with self._session(uid) as cur:  # one transaction: a consistent snapshot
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
                f"select {_CONSENT_COLS} from consents where user_id = %s "
                "order by granted_at, id",
                (uid,),
            )
            consents = cur.fetchall()
        return {"user_id": uid, "moods": moods, "memory": memory, "consents": consents}

    def delete_all(self, user_id: str) -> int:
        uid = _valid_user_id(user_id)
        total = 0
        with self._session(uid) as cur:
            for table, col in _DELETE_ORDER:  # fixed whitelist, not user input
                cur.execute(f"delete from {table} where {col} = %s", (uid,))
                total += cur.rowcount
        return total
