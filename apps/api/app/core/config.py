"""Application settings loaded from environment variables."""

import json
from functools import lru_cache
from pathlib import Path
from typing import Annotated

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

# Repository root: apps/api/app/core/config.py -> parents[4]
REPO_ROOT = Path(__file__).resolve().parents[4]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=REPO_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "VERITAS API"
    environment: str = "development"
    api_v1_prefix: str = "/api/v1"
    # NoDecode: accept a comma-separated string or a JSON array (see validator below).
    cors_origins: Annotated[list[str], NoDecode] = [
        "http://127.0.0.1:3000",
        "http://localhost:3000",
    ]

    # Neon Postgres connection string. When set, all API tables live there;
    # when empty, the API falls back to the local SQLite files below.
    database_url: str | None = None
    # Reserved for later phases. Not used yet.
    redis_url: str | None = None

    # Phase 03: connection management.
    # Fernet key used to encrypt stored API keys and custom header values.
    # Required in production. Development creates a local key file when it is empty.
    connection_encryption_key: str | None = None
    # SQLite file for connections. Default: <repo>/.data/connections.db
    connections_db_path: str | None = None
    # Per-client limit for POST /connections/{id}/test
    connection_test_rate_limit: int = 10
    connection_test_rate_window_seconds: int = 60
    # Maximum response body read from an outbound endpoint (bytes)
    connection_max_response_bytes: int = 1_000_000

    # Phase 04: projects and evaluation runs (SQLite). Default: <repo>/.data/veritas.db
    veritas_db_path: str | None = None

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_cors_origins(cls, value: object) -> object:
        """Accept a comma-separated string or a JSON list."""
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return []
            if raw.startswith("["):
                parsed = json.loads(raw)
                if not isinstance(parsed, list):
                    raise ValueError("CORS_ORIGINS must be a JSON array or a comma-separated list")
                return parsed
            return [origin.strip() for origin in raw.split(",") if origin.strip()]
        return value


def resolve_veritas_db_path(configured: str | None) -> Path:
    """Path of the SQLite file used for projects and evaluation runs."""
    if configured and configured.strip():
        return Path(configured).expanduser()
    return REPO_ROOT / ".data" / "veritas.db"


@lru_cache
def get_settings() -> Settings:
    return Settings()
