"""Authentication: Supabase JWT verification and the development user."""

from app.auth.jwt import AuthError, JwksVerifier, VerifiedUser

# Fixed user id used only by AUTH_MODE=dev-anonymous in APP_ENV=development.
DEV_USER_ID = "00000000-0000-4000-8000-000000000001"

__all__ = ["DEV_USER_ID", "AuthError", "JwksVerifier", "VerifiedUser"]
