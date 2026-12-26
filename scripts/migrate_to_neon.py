"""Copy existing local SQLite data into Neon Postgres (DATABASE_URL).

Run from the repository root after setting DATABASE_URL in .env:

    apps/api/.venv/Scripts/python scripts/migrate_to_neon.py

The script is idempotent: it inserts missing rows and updates existing rows by
id. Encrypted connection secrets are copied unchanged, so keep the same
CONNECTION_ENCRYPTION_KEY (or .data/dev-encryption.key) after the migration.
"""

from __future__ import annotations

import os
import sqlite3
import sys
from contextlib import closing
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "apps" / "api"))

from app.connections.crypto import SecretCipher  # noqa: E402
from app.connections.store import ConnectionStore  # noqa: E402
from app.core.database import Database  # noqa: E402
from app.evaluations.store import EvaluationStore  # noqa: E402
from app.projects.store import ProjectStore  # noqa: E402

DATA_DIR = ROOT / ".data"


def env_value(key: str) -> str:
    value = (os.environ.get(key) or "").strip()
    if value:
        return value
    env_file = ROOT / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if stripped.startswith(f"{key}="):
                return stripped.split("=", 1)[1].strip().strip('"').strip("'")
    return ""


def sqlite_rows(path: Path, query: str) -> list[sqlite3.Row]:
    if not path.exists():
        return []
    with closing(sqlite3.connect(path)) as connection:
        connection.row_factory = sqlite3.Row
        try:
            return connection.execute(query).fetchall()
        except sqlite3.OperationalError:
            return []


def main() -> None:
    url = env_value("DATABASE_URL")
    if not url:
        raise SystemExit("DATABASE_URL is empty. Put the Neon connection string in .env first.")

    database = Database(url=url)
    if not database.is_postgres:
        raise SystemExit("DATABASE_URL must be a PostgreSQL/Neon connection string.")

    # Create tables (and seed the four sample projects) before copying rows.
    key = env_value("CONNECTION_ENCRYPTION_KEY")
    if not key:
        key_file = DATA_DIR / "dev-encryption.key"
        if key_file.exists():
            key = key_file.read_text(encoding="utf-8").strip()
    cipher = SecretCipher(key) if key else None
    if cipher is None:
        raise SystemExit("Set CONNECTION_ENCRYPTION_KEY or keep .data/dev-encryption.key first.")
    ConnectionStore(database, cipher)
    ProjectStore(database)
    EvaluationStore(database)

    with closing(database.connect()) as connection:
        connections = sqlite_rows(DATA_DIR / "connections.db", "SELECT * FROM connections")
        for row in connections:
            connection.execute(
                """
                INSERT INTO connections (
                    id, name, provider, endpoint, auth_type, api_key_header_name,
                    api_key_query_param, http_method, header_names, body_template,
                    response_path, timeout_seconds, secrets_encrypted, status, last_test,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (id) DO UPDATE SET
                    name = EXCLUDED.name, provider = EXCLUDED.provider,
                    endpoint = EXCLUDED.endpoint, auth_type = EXCLUDED.auth_type,
                    api_key_header_name = EXCLUDED.api_key_header_name,
                    api_key_query_param = EXCLUDED.api_key_query_param,
                    http_method = EXCLUDED.http_method, header_names = EXCLUDED.header_names,
                    body_template = EXCLUDED.body_template, response_path = EXCLUDED.response_path,
                    timeout_seconds = EXCLUDED.timeout_seconds,
                    secrets_encrypted = EXCLUDED.secrets_encrypted,
                    status = EXCLUDED.status, last_test = EXCLUDED.last_test,
                    created_at = EXCLUDED.created_at, updated_at = EXCLUDED.updated_at
                """,
                (
                    row["id"],
                    row["name"],
                    row["provider"],
                    row["endpoint"],
                    row["auth_type"],
                    row["api_key_header_name"],
                    row["api_key_query_param"],
                    row["http_method"],
                    row["header_names"],
                    row["body_template"],
                    row["response_path"],
                    row["timeout_seconds"],
                    bytes(row["secrets_encrypted"]),
                    row["status"],
                    row["last_test"],
                    row["created_at"],
                    row["updated_at"],
                ),
            )

        projects = sqlite_rows(DATA_DIR / "veritas.db", "SELECT * FROM projects")
        for row in projects:
            connection.execute(
                """
                INSERT INTO projects (
                    id, name, description, app_type, environment, connection_id,
                    status, created_at, updated_at, archived_at, is_sample
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (id) DO UPDATE SET
                    name = EXCLUDED.name, description = EXCLUDED.description,
                    app_type = EXCLUDED.app_type, environment = EXCLUDED.environment,
                    connection_id = EXCLUDED.connection_id, status = EXCLUDED.status,
                    created_at = EXCLUDED.created_at, updated_at = EXCLUDED.updated_at,
                    archived_at = EXCLUDED.archived_at, is_sample = EXCLUDED.is_sample
                """,
                (
                    row["id"],
                    row["name"],
                    row["description"],
                    row["app_type"],
                    row["environment"],
                    row["connection_id"],
                    row["status"],
                    row["created_at"],
                    row["updated_at"],
                    row["archived_at"],
                    row["is_sample"],
                ),
            )

        runs = sqlite_rows(DATA_DIR / "veritas.db", "SELECT * FROM runs")
        for row in runs:
            connection.execute(
                """
                INSERT INTO runs (id, project_id, created_at, payload)
                VALUES (?, ?, ?, ?)
                ON CONFLICT (id) DO UPDATE SET
                    project_id = EXCLUDED.project_id, created_at = EXCLUDED.created_at,
                    payload = EXCLUDED.payload
                """,
                (row["id"], row["project_id"], row["created_at"], row["payload"]),
            )

        meta = sqlite_rows(DATA_DIR / "veritas.db", "SELECT * FROM meta")
        for row in meta:
            connection.execute(
                "INSERT INTO meta (key, value) VALUES (?, ?) "
                "ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
                (row["key"], row["value"]),
            )
        connection.commit()

    print(
        f"Copied to Neon: {len(connections)} connection(s), {len(projects)} project(s), "
        f"{len(runs)} run(s), {len(meta)} meta row(s)."
    )


if __name__ == "__main__":
    main()
