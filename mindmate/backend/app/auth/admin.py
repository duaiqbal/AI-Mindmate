"""Supabase Admin API client (server-only; uses the service-role key).

Only one operation: delete an auth user, which cascades to every table.
The key is sent in headers and never logged. ``AdminApiError`` messages carry
only a status code or a fixed phrase, never the key, URL query or body.
"""

from __future__ import annotations

import uuid

import httpx


class AdminApiError(RuntimeError):
    """The Admin API call failed. The message is safe to log."""


def delete_auth_user(
    user_id: str,
    *,
    supabase_url: str,
    service_role_key: str,
    http: httpx.Client | None = None,
    timeout: float = 10,
) -> None:
    """DELETE <supabase_url>/auth/v1/admin/users/<user_id>.

    200/204 = deleted, 404 = already gone (both succeed). Anything else, or a
    transport error, raises ``AdminApiError``.
    """
    try:
        uid = str(uuid.UUID(str(user_id)))
    except (ValueError, AttributeError, TypeError):
        raise AdminApiError("invalid user id") from None
    url = f"{supabase_url.rstrip('/')}/auth/v1/admin/users/{uid}"
    headers = {
        "Authorization": f"Bearer {service_role_key}",
        "apikey": service_role_key,
    }
    client = http or httpx.Client(timeout=timeout)
    try:
        resp = client.delete(url, headers=headers)
    except httpx.HTTPError as exc:
        raise AdminApiError(f"transport error ({type(exc).__name__})") from None
    finally:
        if http is None:
            client.close()
    if resp.status_code in (200, 204, 404):
        return
    raise AdminApiError(f"admin api returned status {resp.status_code}")
