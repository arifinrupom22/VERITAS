"""Database access for the VERITAS API.

When ``DATABASE_URL`` is set the API uses Neon Postgres (any PostgreSQL server
with a URL works). When it is empty the API falls back to local SQLite files so
tests and offline development still run without a network database.

Stores use SQLite-style ``?`` placeholders. The wrapper translates them to
``%s`` for Postgres and keeps the same ``execute`` / ``commit`` / ``close``
surface for both engines.
"""

from __future__ import annotations

import atexit
import sqlite3
import threading
from pathlib import Path
from typing import Any, Literal

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

Dialect = Literal["postgres", "sqlite"]

_POOLS: dict[str, ConnectionPool] = {}
_POOLS_LOCK = threading.Lock()


def normalize_database_url(url: str | None) -> str | None:
    value = (url or "").strip()
    if not value:
        return None
    if value.startswith("postgres://"):
        return "postgresql://" + value.removeprefix("postgres://")
    return value


def _pool_for(url: str) -> ConnectionPool:
    """One small connection pool per database URL, shared by all stores."""
    with _POOLS_LOCK:
        pool = _POOLS.get(url)
        if pool is None:
            pool = ConnectionPool(
                conninfo=url,
                min_size=0,
                max_size=5,
                timeout=15,
                # Verify pooled connections before use: Neon closes idle SSL
                # connections, which would otherwise fail the next request.
                check=ConnectionPool.check_connection,
                kwargs={"row_factory": dict_row, "connect_timeout": 10},
                name="veritas-api",
            )
            _POOLS[url] = pool
        return pool


def close_database_pools() -> None:
    with _POOLS_LOCK:
        pools = list(_POOLS.values())
        _POOLS.clear()
    for pool in pools:
        pool.close()


atexit.register(close_database_pools)


class DbConnection:
    """Small proxy over sqlite3/psycopg connections with one call surface."""

    def __init__(
        self,
        raw: Any,
        dialect: Dialect,
        pool: ConnectionPool | None = None,
    ) -> None:
        self._raw = raw
        self._dialect = dialect
        self._pool = pool

    def execute(self, query: str, params: Any = ()) -> Any:
        if self._dialect == "postgres":
            cursor = self._raw.cursor()
            cursor.execute(query.replace("?", "%s"), tuple(params) if params else None)
            # End the read transaction now so pooled connections return idle.
            if query.lstrip()[:6].upper() == "SELECT":
                self._raw.commit()
            return cursor
        return self._raw.execute(query, params)

    def executescript(self, script: str) -> None:
        if self._dialect == "sqlite":
            self._raw.executescript(script)
            return
        cursor = self._raw.cursor()
        try:
            for statement in script.split(";"):
                cleaned = statement.strip()
                if cleaned:
                    cursor.execute(cleaned)
        finally:
            cursor.close()

    def commit(self) -> None:
        self._raw.commit()

    def close(self) -> None:
        if self._pool is not None:
            self._pool.putconn(self._raw)
        else:
            self._raw.close()

    def __enter__(self) -> DbConnection:
        return self

    def __exit__(self, *_exc: object) -> None:
        self.close()


class Database:
    """Connection factory for one database target (Postgres URL or SQLite file)."""

    def __init__(
        self,
        *,
        url: str | None = None,
        sqlite_path: Path | str | None = None,
    ) -> None:
        self.url = normalize_database_url(url)
        self.sqlite_path = Path(sqlite_path).expanduser() if sqlite_path is not None else None
        self.dialect: Dialect = "postgres" if self.url else "sqlite"
        if self.dialect == "sqlite":
            if self.sqlite_path is None:
                raise ValueError("A SQLite path is required when DATABASE_URL is empty.")
            self.sqlite_path.parent.mkdir(parents=True, exist_ok=True)

    @classmethod
    def from_store_target(
        cls,
        target: Database | Path | str,
        *,
        url: str | None = None,
    ) -> Database:
        """Accept a shared Database or a SQLite path (used by tests)."""
        if isinstance(target, Database):
            return target
        return cls(url=url, sqlite_path=target)

    @property
    def is_postgres(self) -> bool:
        return self.dialect == "postgres"

    def schema(self, sqlite_schema: str) -> str:
        """Return DDL for the active engine (BLOB becomes BYTEA on Postgres)."""
        return sqlite_schema.replace("BLOB", "BYTEA") if self.is_postgres else sqlite_schema

    def connect(self) -> DbConnection:
        if self.is_postgres:
            assert self.url is not None
            pool = _pool_for(self.url)
            return DbConnection(pool.getconn(), "postgres", pool=pool)
        raw = sqlite3.connect(self.sqlite_path)
        raw.row_factory = sqlite3.Row
        return DbConnection(raw, "sqlite")
