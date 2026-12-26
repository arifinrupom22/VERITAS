"""Shared FastAPI dependencies for the API routes.

Kept in one module so routes can depend on each other's stores without
circular imports.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from app.connections.crypto import load_secret_cipher
from app.connections.service import ConnectionService, SlidingWindowRateLimiter
from app.connections.store import ConnectionStore
from app.core.config import REPO_ROOT, get_settings, resolve_veritas_db_path
from app.core.database import Database
from app.projects.service import ProjectService
from app.projects.store import ProjectStore


def resolve_db_path(configured: str | None) -> Path:
    if configured and configured.strip():
        return Path(configured).expanduser()
    return REPO_ROOT / ".data" / "connections.db"


@lru_cache
def get_veritas_database() -> Database:
    """Shared database for projects and evaluation runs.

    Uses Neon Postgres when DATABASE_URL is set, else the local SQLite file.
    """
    settings = get_settings()
    return Database(
        url=settings.database_url,
        sqlite_path=resolve_veritas_db_path(settings.veritas_db_path),
    )


@lru_cache
def get_connection_database() -> Database:
    """Database for encrypted provider connections (same Neon DB when configured)."""
    settings = get_settings()
    if settings.database_url and settings.database_url.strip():
        return get_veritas_database()
    return Database(sqlite_path=resolve_db_path(settings.connections_db_path))


@lru_cache
def get_connection_service() -> ConnectionService:
    settings = get_settings()
    sqlite_path = resolve_db_path(settings.connections_db_path)
    cipher = load_secret_cipher(
        settings.environment,
        settings.connection_encryption_key,
        sqlite_path.parent,
    )
    store = ConnectionStore(get_connection_database(), cipher)
    limiter = SlidingWindowRateLimiter(
        limit=settings.connection_test_rate_limit,
        window_seconds=settings.connection_test_rate_window_seconds,
    )
    return ConnectionService(
        store,
        max_response_bytes=settings.connection_max_response_bytes,
        rate_limiter=limiter,
    )


@lru_cache
def get_project_store() -> ProjectStore:
    return ProjectStore(get_veritas_database())


@lru_cache
def get_project_service() -> ProjectService:
    return ProjectService(get_project_store())
