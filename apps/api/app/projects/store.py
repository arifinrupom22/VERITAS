"""Project store for the API server (Neon Postgres or local SQLite).

Projects are seeded once with four clearly labelled sample projects
(``is_sample``) so the workspace is not empty on first launch.
"""

from __future__ import annotations

from contextlib import closing
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.core.database import Database
from app.projects.schemas import ProjectPublic

_SCHEMA = """
CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    app_type TEXT NOT NULL,
    environment TEXT NOT NULL,
    connection_id TEXT,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    archived_at TEXT,
    is_sample INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
"""

_SEED_PROJECTS = (
    {
        "id": "prj_sample_support",
        "name": "Support Assistant",
        "description": (
            "A retrieval-augmented support assistant that answers customer questions "
            "from the public help centre."
        ),
        "app_type": "RAG / knowledge base",
        "environment": "Production",
        "status": "active",
        "created_at": "2026-11-04T09:15:00+00:00",
        "updated_at": "2026-12-12T14:30:00+00:00",
        "archived_at": None,
    },
    {
        "id": "prj_sample_onboarding",
        "name": "Onboarding Copilot",
        "description": (
            "A chat assistant that guides new users through workspace setup and "
            "explains the first steps."
        ),
        "app_type": "Chat assistant",
        "environment": "Staging",
        "status": "active",
        "created_at": "2026-11-18T11:40:00+00:00",
        "updated_at": "2026-12-16T10:05:00+00:00",
        "archived_at": None,
    },
    {
        "id": "prj_sample_release_notes",
        "name": "Release Notes Writer",
        "description": (
            "A text generation workflow that turns merged change lists into short, "
            "readable release notes."
        ),
        "app_type": "Text generation",
        "environment": "Development",
        "status": "active",
        "created_at": "2026-12-02T08:20:00+00:00",
        "updated_at": "2026-12-19T16:45:00+00:00",
        "archived_at": None,
    },
    {
        "id": "prj_sample_legacy_faq",
        "name": "Legacy FAQ Bot",
        "description": (
            "The older FAQ assistant. It was archived after the Support Assistant replaced it."
        ),
        "app_type": "Chat assistant",
        "environment": "Production",
        "status": "archived",
        "created_at": "2026-10-08T13:00:00+00:00",
        "updated_at": "2026-11-21T09:10:00+00:00",
        "archived_at": "2026-11-21T09:10:00+00:00",
    },
)


def _iso(value: datetime) -> str:
    return value.astimezone(UTC).isoformat()


class ProjectStore:
    """Stores projects in Neon Postgres or a local SQLite file."""

    def __init__(self, target: Database | Path | str, *, url: str | None = None) -> None:
        self.database = Database.from_store_target(target, url=url)
        with closing(self._connect()) as connection:
            connection.executescript(self.database.schema(_SCHEMA))
            self._seed_once(connection)
            connection.commit()

    def _connect(self):
        return self.database.connect()

    def _seed_once(self, connection: Any) -> None:
        row = connection.execute("SELECT value FROM meta WHERE key = 'projects_seeded'").fetchone()
        if row is not None:
            return
        for project in _SEED_PROJECTS:
            connection.execute(
                """
                INSERT INTO projects (
                    id, name, description, app_type, environment, connection_id,
                    status, created_at, updated_at, archived_at, is_sample
                ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, 1)
                ON CONFLICT (id) DO NOTHING
                """,
                (
                    project["id"],
                    project["name"],
                    project["description"],
                    project["app_type"],
                    project["environment"],
                    project["status"],
                    project["created_at"],
                    project["updated_at"],
                    project["archived_at"],
                ),
            )
        connection.execute(
            "INSERT INTO meta (key, value) VALUES ('projects_seeded', '1') "
            "ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value"
        )

    @staticmethod
    def _row_to_project(row: Any) -> ProjectPublic:
        return ProjectPublic(
            id=row["id"],
            name=row["name"],
            description=row["description"],
            app_type=row["app_type"],
            environment=row["environment"],
            connection_id=row["connection_id"],
            status=row["status"],
            created_at=datetime.fromisoformat(row["created_at"]),
            updated_at=datetime.fromisoformat(row["updated_at"]),
            archived_at=(
                datetime.fromisoformat(row["archived_at"]) if row["archived_at"] else None
            ),
            is_sample=bool(row["is_sample"]),
        )

    def list_projects(self) -> list[ProjectPublic]:
        with closing(self._connect()) as connection:
            rows = connection.execute(
                "SELECT * FROM projects ORDER BY created_at DESC, id DESC"
            ).fetchall()
        return [self._row_to_project(row) for row in rows]

    def get_project(self, project_id: str) -> ProjectPublic | None:
        with closing(self._connect()) as connection:
            row = connection.execute(
                "SELECT * FROM projects WHERE id = ?", (project_id,)
            ).fetchone()
        if row is None:
            return None
        return self._row_to_project(row)

    def insert(self, project: ProjectPublic) -> ProjectPublic:
        with closing(self._connect()) as connection:
            connection.execute(
                """
                INSERT INTO projects (
                    id, name, description, app_type, environment, connection_id,
                    status, created_at, updated_at, archived_at, is_sample
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    project.id,
                    project.name,
                    project.description,
                    project.app_type,
                    project.environment,
                    project.connection_id,
                    project.status,
                    _iso(project.created_at),
                    _iso(project.updated_at),
                    _iso(project.archived_at) if project.archived_at else None,
                    int(project.is_sample),
                ),
            )
            connection.commit()
        return project

    def update(self, project: ProjectPublic) -> ProjectPublic:
        with closing(self._connect()) as connection:
            cursor = connection.execute(
                """
                UPDATE projects SET
                    name = ?, description = ?, app_type = ?, environment = ?,
                    connection_id = ?, status = ?, updated_at = ?, archived_at = ?
                WHERE id = ?
                """,
                (
                    project.name,
                    project.description,
                    project.app_type,
                    project.environment,
                    project.connection_id,
                    project.status,
                    _iso(project.updated_at),
                    _iso(project.archived_at) if project.archived_at else None,
                    project.id,
                ),
            )
            connection.commit()
            if cursor.rowcount == 0:
                raise KeyError(project.id)
        return project

    def set_connection(self, project_id: str, connection_id: str | None) -> ProjectPublic | None:
        with closing(self._connect()) as connection:
            cursor = connection.execute(
                "UPDATE projects SET connection_id = ?, updated_at = ? WHERE id = ?",
                (connection_id, _iso(datetime.now(UTC)), project_id),
            )
            connection.commit()
            if cursor.rowcount == 0:
                return None
        return self.get_project(project_id)

    def clear_connection(self, connection_id: str) -> int:
        with closing(self._connect()) as connection:
            cursor = connection.execute(
                "UPDATE projects SET connection_id = NULL, updated_at = ? WHERE connection_id = ?",
                (_iso(datetime.now(UTC)), connection_id),
            )
            connection.commit()
            return cursor.rowcount

    def delete(self, project_id: str) -> bool:
        with closing(self._connect()) as connection:
            cursor = connection.execute("DELETE FROM projects WHERE id = ?", (project_id,))
            connection.commit()
            return cursor.rowcount > 0
