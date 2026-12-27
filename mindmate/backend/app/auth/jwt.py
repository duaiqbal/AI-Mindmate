"""Supabase access-token verification against the project JWKS.

Accepts ES256 and RS256 only (the algorithm is pinned per key type, so HS256
and ``none`` can never be selected by a token). Checks signature, ``exp``,
``aud == "authenticated"``, ``iss == <supabase_url>/auth/v1`` and a UUID
``sub``. Tokens are never logged and never included in error messages.
"""

from __future__ import annotations

import threading
import time
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

import httpx
import jwt
from jwt.algorithms import ECAlgorithm, RSAAlgorithm

AUDIENCE = "authenticated"
_KTY_FOR_ALG = {"ES256": "EC", "RS256": "RSA"}
_FETCH_TIMEOUT_SECONDS = 5.0


class AuthError(Exception):
    """Any verification failure. The message never contains the token."""


@dataclass(frozen=True)
class VerifiedUser:
    user_id: str
    email: str | None = None


class JwksVerifier:
    def __init__(
        self,
        supabase_url: str,
        *,
        http: httpx.Client | None = None,
        cache_seconds: float = 600,
        min_refetch_seconds: float = 30,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._base = supabase_url.strip().rstrip("/")
        self._issuer = f"{self._base}/auth/v1"
        self._jwks_url = f"{self._issuer}/.well-known/jwks.json"
        self._http = http or httpx.Client(timeout=_FETCH_TIMEOUT_SECONDS)
        self._cache_seconds = cache_seconds
        self._min_refetch = min_refetch_seconds
        self._clock = clock
        self._keys: dict[str, dict[str, Any]] = {}
        self._fetched_at: float | None = None
        self._last_forced: float | None = None
        self._lock = threading.Lock()

    @property
    def issuer(self) -> str:
        return self._issuer

    def _fetch(self) -> None:
        try:
            resp = self._http.get(self._jwks_url)
            resp.raise_for_status()
            keys = resp.json()["keys"]
            parsed = {k["kid"]: k for k in keys if isinstance(k, dict) and "kid" in k}
        except Exception as exc:  # network, status, JSON or shape problems
            raise AuthError("jwks_unavailable") from exc
        self._keys = parsed
        self._fetched_at = self._clock()

    def _find_jwk(self, kid: str) -> dict[str, Any]:
        with self._lock:
            now = self._clock()
            stale = (
                self._fetched_at is None
                or now - self._fetched_at >= self._cache_seconds
            )
            fetched_now = False
            if stale:
                self._fetch()
                fetched_now = True
            jwk = self._keys.get(kid)
            if jwk is None and not fetched_now:
                # Unknown kid: refetch once, but not more than once per window.
                if self._last_forced is None or now - self._last_forced >= self._min_refetch:
                    self._last_forced = now
                    self._fetch()
                    jwk = self._keys.get(kid)
            if jwk is None:
                raise AuthError("unknown_kid")
            return jwk

    def verify(self, token: str) -> VerifiedUser:
        try:
            header = jwt.get_unverified_header(token)
        except jwt.PyJWTError as exc:
            raise AuthError("malformed_token") from exc
        alg = header.get("alg")
        kid = header.get("kid")
        if alg not in _KTY_FOR_ALG or not isinstance(kid, str) or not kid:
            raise AuthError("unsupported_algorithm_or_kid")

        jwk = self._find_jwk(kid)
        if jwk.get("kty") != _KTY_FOR_ALG[alg]:
            raise AuthError("key_type_mismatch")
        if "alg" in jwk and jwk["alg"] != alg:
            raise AuthError("key_alg_mismatch")

        try:
            key = (ECAlgorithm if alg == "ES256" else RSAAlgorithm).from_jwk(jwk)
            claims = jwt.decode(
                token,
                key,
                algorithms=[alg],
                audience=AUDIENCE,
                issuer=self._issuer,
                options={"require": ["exp", "sub", "aud", "iss"]},
                leeway=30,
            )
            user_id = str(uuid.UUID(str(claims["sub"])))
        except (jwt.PyJWTError, ValueError, TypeError) as exc:
            raise AuthError("invalid_token") from exc
        email = claims.get("email")
        return VerifiedUser(user_id, email if isinstance(email, str) else None)
