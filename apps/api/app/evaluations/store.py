"""Evaluation run store for the API server (Neon Postgres or local SQLite)."""

from __future__ import annotations

import json
from contextlib import closing
from datetime import UTC
from pathlib import Path

from app.core.database import Database
from app.evaluations.schemas import RunPublic

_SCHEMA = """
CREATE TABLE IF NOT EXISTS runs (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    payload TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_runs_project ON runs (project_id, created_at DESC);
"""


class EvaluationStore:
    def __init__(self, target: Database | Path | str, *, url: str | None = None) -> None:
        self.database = Database.from_store_target(target, url=url)
        with closing(self._connect()) as connection:
            connection.executescript(self.database.schema(_SCHEMA))
            connection.commit()

    def _connect(self):
        return self.database.connect()

    def insert(self, run: RunPublic) -> RunPublic:
        with closing(self._connect()) as connection:
            connection.execute(
                "INSERT INTO runs (id, project_id, created_at, payload) VALUES (?, ?, ?, ?)",
                (
                    run.id,
                    run.project_id,
                    run.created_at.astimezone(UTC).isoformat(),
                    run.model_dump_json(),
                ),
            )
            connection.commit()
        return run

    def get(self, run_id: str) -> RunPublic | None:
        with closing(self._connect()) as connection:
            row = connection.execute("SELECT payload FROM runs WHERE id = ?", (run_id,)).fetchone()
        if row is None:
            return None
        return RunPublic.model_validate(json.loads(row["payload"]))

    def list_runs(
        self, *, project_id: str | None = None, limit: int | None = None
    ) -> list[RunPublic]:
        query = "SELECT payload FROM runs"
        params: list[object] = []
        if project_id:
            query += " WHERE project_id = ?"
            params.append(project_id)
        # Runs are append-only, so id is a stable tiebreaker on both engines.
        query += " ORDER BY created_at DESC, id DESC"
        if limit is not None:
            query += " LIMIT ?"
            params.append(max(1, limit))
        with closing(self._connect()) as connection:
            rows = connection.execute(query, params).fetchall()
        return [RunPublic.model_validate(json.loads(row["payload"])) for row in rows]

    def all(self) -> list[RunPublic]:
        return self.list_runs()
