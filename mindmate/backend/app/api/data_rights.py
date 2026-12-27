"""Data-rights endpoints: export all data, delete account + all data.

Neither endpoint requires consent: a user can always take their data out or
erase it.
"""

from __future__ import annotations

import logging

import httpx
from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_current_user_id, get_repository
from app.auth.admin import AdminApiError, delete_auth_user
from app.config import AdminSettings
from app.db.repository import Repository

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/v1", tags=["data-rights"])


def get_admin_settings() -> AdminSettings:
    return AdminSettings()


def get_admin_http() -> httpx.Client | None:
    """HTTP client for the Admin API; None = create one per call (tests override)."""
    return None


@router.get("/export")
def export_data(
    user_id: str = Depends(get_current_user_id),
    repo: Repository = Depends(get_repository),
) -> dict:
    """Return all of the user's data as a portable JSON object."""
    return repo.export_all(user_id)


@router.delete("/account", status_code=204)
def delete_account(
    user_id: str = Depends(get_current_user_id),
    repo: Repository = Depends(get_repository),
    admin: AdminSettings = Depends(get_admin_settings),
    http: httpx.Client | None = Depends(get_admin_http),
) -> None:
    """Delete the auth user (all rows cascade) and the user's data.

    With Supabase configured the Admin API is called first; on failure the
    route returns 502 and does not claim success. Without it, only
    development mode may fall back to deleting the repository data.
    """
    url = admin.project_url()
    key = admin.service_role_key()
    if url and key:
        try:
            delete_auth_user(user_id, supabase_url=url, service_role_key=key, http=http)
        except AdminApiError as exc:
            logger.error("account deletion failed: %s", exc)
            raise HTTPException(status_code=502, detail="account_deletion_failed") from None
        repo.delete_all(user_id)  # cleanup; a no-op after the cascade
        return
    if admin.app_env != "development":
        logger.error("account deletion not configured (Admin API settings missing)")
        raise HTTPException(status_code=503, detail="account_deletion_not_configured")
    logger.warning(
        "Admin API not configured: deleted the user's data but not the auth user"
    )
    repo.delete_all(user_id)
