"""Application settings loaded from environment variables.

Rules (see .kiro/steering/tech.md):
- Secrets live only in environment variables.
- Secret fields have NO defaults: a missing required value fails fast with a
  clear error, rather than silently using an insecure default.
- APP_ENV is non-secret and may default to "development".
"""

from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed application settings.

    Loaded from environment variables (and a local .env if present). Field
    names are case-insensitive against env var names.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Non-secret, safe default.
    app_env: str = Field(default="development")

    # --- Secrets: required, no defaults (startup fails if missing) ---
    supabase_url: str = Field(...)
    supabase_anon_key: str = Field(...)
    supabase_service_role_key: str = Field(...)
    supabase_jwt_secret: str = Field(...)

    # --- LLM gateway config (required so the one gateway is always configured) ---
    llm_model_name: str = Field(...)
    llm_timeout_seconds: float = Field(...)


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance.

    Raises pydantic.ValidationError with a clear message if a required
    environment variable is missing.
    """
    return Settings()


class AuthSettings(BaseSettings):
    """Auth settings. No secrets, so the app (and /health) starts without any."""

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    app_env: str = Field(default="development")
    auth_mode: Literal["jwt", "dev-anonymous"] = Field(default="jwt")
    supabase_url: str | None = Field(default=None)

    def project_url(self) -> str | None:
        """SUPABASE_URL without blanks or trailing slash, or None when unset."""
        value = (self.supabase_url or "").strip().rstrip("/")
        return value or None

    def dev_anonymous_allowed(self) -> bool:
        return self.auth_mode == "dev-anonymous" and self.app_env == "development"


class DbSettings(BaseSettings):
    """Database settings. The DSN is a secret: optional, never logged."""

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    app_env: str = Field(default="development")
    supabase_db_url: SecretStr | None = Field(default=None)

    def db_url(self) -> str | None:
        """The DSN as plain text, or None when unset or blank."""
        if self.supabase_db_url is None:
            return None
        return self.supabase_db_url.get_secret_value().strip() or None


class AdminSettings(BaseSettings):
    """Supabase Admin API settings. The service-role key is a server-only secret."""

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    app_env: str = Field(default="development")
    supabase_url: str | None = Field(default=None)
    supabase_service_role_key: SecretStr | None = Field(default=None)

    def project_url(self) -> str | None:
        value = (self.supabase_url or "").strip().rstrip("/")
        return value or None

    def service_role_key(self) -> str | None:
        if self.supabase_service_role_key is None:
            return None
        return self.supabase_service_role_key.get_secret_value().strip() or None


class RateLimitSettings(BaseSettings):
    """Per-user limit on /v1/chat (non-secret; per process)."""

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    chat_rate_limit_per_minute: int = Field(default=20, ge=1)


class CorsSettings(BaseSettings):
    """Browser origins allowed to call the API (non-secret).

    Kept separate from Settings so the server can start without secrets.
    Comma-separated list, e.g. "http://localhost:5173,https://app.example".
    """

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    cors_allow_origins: str = Field(default="http://localhost:5173")

    def origins(self) -> list[str]:
        return [o.strip() for o in self.cors_allow_origins.split(",") if o.strip()]


class LlmSettings(BaseSettings):
    """LLM provider settings (OpenRouter).

    The API key is optional: without it the chat endpoint uses the safe
    template fallback. The key is a SecretStr so it never appears in logs or
    reprs. The model must be an open-weight model; the default is a free
    OpenRouter variant (free variants rotate, so it stays configurable).
    """

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    openrouter_api_key: SecretStr | None = Field(default=None)
    llm_model_name: str = Field(default="google/gemma-4-31b-it:free")
    llm_timeout_seconds: float = Field(default=30.0, gt=0, le=120)
    # Tried in order when the primary model is busy (ERNIE was delisted).
    llm_fallback_models: str = Field(
        default="google/gemma-4-26b-a4b-it:free,z-ai/glm-5.3:free"
    )
    # Each retry re-runs the whole chain; keep it low to save the free quota.
    llm_max_retries: int = Field(default=1, ge=0, le=5)
    llm_base_url: str = Field(default="https://openrouter.ai/api/v1")

    # Cloudflare Workers AI (primary when both id and token are set).
    cloudflare_account_id: str | None = Field(default=None)
    cloudflare_api_token: SecretStr | None = Field(default=None)
    cloudflare_llm_model: str = Field(default="@cf/google/gemma-4-26b-a4b-it")

    def cloudflare_account(self) -> str | None:
        """The account id, or None when unset or blank."""
        value = (self.cloudflare_account_id or "").strip()
        return value or None

    def cloudflare_token(self) -> str | None:
        """The token as plain text, or None when unset or blank."""
        if self.cloudflare_api_token is None:
            return None
        value = self.cloudflare_api_token.get_secret_value().strip()
        return value or None

    def fallbacks(self) -> list[str]:
        """Fallback model ids, in order, without blanks or duplicates."""
        seen: list[str] = []
        for m in self.llm_fallback_models.split(","):
            m = m.strip()
            if m and m != self.llm_model_name and m not in seen:
                seen.append(m)
        return seen

    def api_key(self) -> str | None:
        """The key as plain text, or None when unset or blank."""
        if self.openrouter_api_key is None:
            return None
        value = self.openrouter_api_key.get_secret_value().strip()
        return value or None
