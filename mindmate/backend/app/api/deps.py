"""FastAPI dependencies: current user + repository.

Tests override these via app.dependency_overrides. get_current_user_id verifies
the Supabase access token (see app.auth.jwt). The Postgres-backed repository
arrives in a later task; the in-memory one is the default for now.
"""

from __future__ import annotations

from functools import lru_cache

from fastapi import Depends, Header, HTTPException

from app.auth import DEV_USER_ID, AuthError, JwksVerifier
from app.config import AuthSettings
from app.db.repository import InMemoryRepository, Repository

# A single in-memory repo instance as the default (dev/test).
_default_repo = InMemoryRepository()


def get_repository() -> Repository:
    return _default_repo


class AuthConfigError(RuntimeError):
    """Unsafe auth configuration; the app must not start."""


def check_auth_settings(settings: AuthSettings) -> None:
    """Fail closed: dev-anonymous is only legal when APP_ENV=development."""
    if settings.auth_mode == "dev-anonymous" and settings.app_env != "development":
        raise AuthConfigError(
            "AUTH_MODE=dev-anonymous is refused unless APP_ENV=development"
        )


@lru_cache
def _cached_auth_settings() -> AuthSettings:
    return AuthSettings()


def get_auth_settings() -> AuthSettings:
    settings = _cached_auth_settings()
    check_auth_settings(settings)
    return settings


_verifiers: dict[str, JwksVerifier] = {}


def get_verifier(settings: AuthSettings = Depends(get_auth_settings)) -> JwksVerifier:
    """One lazily created verifier per Supabase URL, shared by the process."""
    url = settings.project_url()
    if url is None:
        raise HTTPException(
            status_code=401,
            detail="auth_not_configured",
            headers={"WWW-Authenticate": "Bearer"},
        )
    verifier = _verifiers.get(url)
    if verifier is None:
        verifier = _verifiers[url] = JwksVerifier(url)
    return verifier


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=401, detail=detail, headers={"WWW-Authenticate": "Bearer"}
    )


def get_current_user_id(
    authorization: str | None = Header(default=None),
    settings: AuthSettings = Depends(get_auth_settings),
) -> str:
    """Return the verified user id, or raise 401 with WWW-Authenticate: Bearer."""
    if not authorization:
        if settings.dev_anonymous_allowed():
            return DEV_USER_ID
        raise _unauthorized("missing_token")
    scheme, _, token = authorization.partition(" ")
    token = token.strip()
    if scheme.lower() != "bearer" or not token:
        raise _unauthorized("invalid_token")
    verifier = get_verifier(settings)
    try:
        return verifier.verify(token).user_id
    except AuthError:
        raise _unauthorized("invalid_token") from None
