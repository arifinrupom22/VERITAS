"""Connection store for the API server (Neon Postgres or local SQLite).

Credentials (API key and custom header values) are encrypted before they reach
the database. Public configuration and test status are stored as plain columns.
"""

from __future__ import annotations

import json
import uuid
from contextlib import closing
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.connections.crypto import SecretCipher, Secrets
from app.connections.schemas import ConnectionStatus, HttpMethod, Provider
from app.core.database import Database

_SCHEMA = """
CREATE TABLE IF NOT EXISTS connections (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    provider TEXT NOT NULL,
    endpoint TEXT NOT NULL,
    auth_type TEXT NOT NULL,
    api_key_header_name TEXT,
    api_key_query_param TEXT,
    http_method TEXT NOT NULL,
    header_names TEXT NOT NULL,
    body_template TEXT NOT NULL,
    response_path TEXT NOT NULL,
    timeout_seconds INTEGER NOT NULL,
    secrets_encrypted BLOB NOT NULL,
    status TEXT NOT NULL,
    last_test TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
)
"""


def utc_now() -> datetime:
    return datetime.now(UTC)


def _iso(value: datetime) -> str:
    return value.astimezone(UTC).isoformat()


@dataclass
class ConnectionRecord:
    """Internal representation. ``secrets`` is only filled when explicitly requested."""

    id: str
    name: str
    provider: Provider
    endpoint: str
    auth_type: str
    api_key_header_name: str | None
    api_key_query_param: str | None
    http_method: HttpMethod
    header_names: list[str]
    body_template: str
    response_path: str
    timeout_seconds: int
    status: ConnectionStatus
    last_test: dict | None
    created_at: datetime
    updated_at: datetime
    secrets_token: bytes
    secrets: Secrets | None = field(default=None, repr=False)


def new_connection_id() -> str:
    return f"conn_{uuid.uuid4().hex[:16]}"


class ConnectionStore:
    """Stores connections in Neon Postgres or a local SQLite file."""

    def __init__(
        self, target: Database | Path | str, cipher: SecretCipher, *, url: str | None = None
    ) -> None:
        self.database = Database.from_store_target(target, url=url)
        self.db_path = self.database.sqlite_path
        self._cipher = cipher
        with closing(self._connect()) as connection:
            connection.execute(self.database.schema(_SCHEMA))
            connection.commit()

    def _connect(self):
        return self.database.connect()

    def _row_to_record(self, row: Any, *, with_secrets: bool = False) -> ConnectionRecord:
        token = bytes(row["secrets_encrypted"])
        record = ConnectionRecord(
            id=row["id"],
            name=row["name"],
            provider=Provider(row["provider"]),
            endpoint=row["endpoint"],
            auth_type=row["auth_type"],
            api_key_header_name=row["api_key_header_name"],
            api_key_query_param=row["api_key_query_param"],
            http_method=HttpMethod(row["http_method"]),
            header_names=list(json.loads(row["header_names"])),
            body_template=row["body_template"],
            response_path=row["response_path"],
            timeout_seconds=int(row["timeout_seconds"]),
            status=ConnectionStatus(row["status"]),
            last_test=json.loads(row["last_test"]) if row["last_test"] else None,
            created_at=datetime.fromisoformat(row["created_at"]),
            updated_at=datetime.fromisoformat(row["updated_at"]),
            secrets_token=token,
        )
        if with_secrets:
            record.secrets = self._cipher.decrypt(token)
        return record

    def decrypt_secrets(self, token: bytes) -> Secrets:
        """Decrypt the stored credential blob for a single record."""
        return self._cipher.decrypt(token)

    def list_records(self) -> list[ConnectionRecord]:
        with closing(self._connect()) as connection:
            rows = connection.execute(
                "SELECT * FROM connections ORDER BY created_at DESC, id DESC"
            ).fetchall()
        return [self._row_to_record(row) for row in rows]

    def get_record(
        self, connection_id: str, *, with_secrets: bool = False
    ) -> ConnectionRecord | None:
        with closing(self._connect()) as connection:
            row = connection.execute(
                "SELECT * FROM connections WHERE id = ?", (connection_id,)
            ).fetchone()
        if row is None:
            return None
        return self._row_to_record(row, with_secrets=with_secrets)

    def insert(self, record: ConnectionRecord, secrets: Secrets) -> ConnectionRecord:
        token = self._cipher.encrypt(secrets)
        record.secrets_token = token
        with closing(self._connect()) as connection:
            connection.execute(
                """
                INSERT INTO connections (
                    id, name, provider, endpoint, auth_type, api_key_header_name,
                    api_key_query_param, http_method, header_names, body_template,
                    response_path, timeout_seconds, secrets_encrypted, status, last_test,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    record.id,
                    record.name,
                    record.provider.value,
                    record.endpoint,
                    record.auth_type,
                    record.api_key_header_name,
                    record.api_key_query_param,
                    record.http_method.value,
                    json.dumps(record.header_names),
                    record.body_template,
                    record.response_path,
                    record.timeout_seconds,
                    token,
                    record.status.value,
                    json.dumps(record.last_test) if record.last_test else None,
                    _iso(record.created_at),
                    _iso(record.updated_at),
                ),
            )
            connection.commit()
        record.secrets = secrets
        return record

    def update(self, record: ConnectionRecord, secrets: Secrets) -> ConnectionRecord:
        token = self._cipher.encrypt(secrets)
        record.secrets_token = token
        with closing(self._connect()) as connection:
            cursor = connection.execute(
                """
                UPDATE connections SET
                    name = ?, provider = ?, endpoint = ?, auth_type = ?,
                    api_key_header_name = ?, api_key_query_param = ?, http_method = ?,
                    header_names = ?, body_template = ?, response_path = ?,
                    timeout_seconds = ?, secrets_encrypted = ?, status = ?, last_test = ?,
                    updated_at = ?
                WHERE id = ?
                """,
                (
                    record.name,
                    record.provider.value,
                    record.endpoint,
                    record.auth_type,
                    record.api_key_header_name,
                    record.api_key_query_param,
                    record.http_method.value,
                    json.dumps(record.header_names),
                    record.body_template,
                    record.response_path,
                    record.timeout_seconds,
                    token,
                    record.status.value,
                    json.dumps(record.last_test) if record.last_test else None,
                    _iso(record.updated_at),
                    record.id,
                ),
            )
            connection.commit()
            if cursor.rowcount == 0:
                raise KeyError(record.id)
        record.secrets = secrets
        return record

    def set_test_result(
        self,
        connection_id: str,
        status: ConnectionStatus,
        last_test: dict,
    ) -> ConnectionRecord | None:
        with closing(self._connect()) as connection:
            cursor = connection.execute(
                "UPDATE connections SET status = ?, last_test = ? WHERE id = ?",
                (status.value, json.dumps(last_test), connection_id),
            )
            connection.commit()
            if cursor.rowcount == 0:
                return None
        return self.get_record(connection_id)

    def delete(self, connection_id: str) -> bool:
        with closing(self._connect()) as connection:
            cursor = connection.execute("DELETE FROM connections WHERE id = ?", (connection_id,))
            connection.commit()
            return cursor.rowcount > 0
