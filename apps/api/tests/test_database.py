from pathlib import Path

import pytest

from app.core.database import Database, normalize_database_url


def test_normalize_database_url_handles_common_forms() -> None:
    assert normalize_database_url(None) is None
    assert normalize_database_url("   ") is None
    assert (
        normalize_database_url("postgres://user:pass@host.example/neondb?sslmode=require")
        == "postgresql://user:pass@host.example/neondb?sslmode=require"
    )
    assert (
        normalize_database_url(" postgresql://user:pass@host.example/neondb ")
        == "postgresql://user:pass@host.example/neondb"
    )


def test_database_uses_postgres_dialect_when_url_is_set_without_connecting() -> None:
    # Constructing the database must not open a network connection.
    database = Database(url="postgresql://user:pass@example.invalid/neondb")

    assert database.is_postgres is True
    assert database.dialect == "postgres"
    assert database.schema("x BLOB NOT NULL") == "x BYTEA NOT NULL"


def test_database_uses_sqlite_file_when_url_is_empty(tmp_path: Path) -> None:
    db_file = tmp_path / "nested" / "veritas.db"
    database = Database(url="", sqlite_path=db_file)

    assert database.is_postgres is False
    assert database.dialect == "sqlite"
    assert db_file.parent.exists()
    assert database.schema("x BLOB NOT NULL") == "x BLOB NOT NULL"


def test_database_requires_sqlite_path_without_url() -> None:
    with pytest.raises(ValueError, match="SQLite path"):
        Database()
