"""Project management service."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from app.projects.schemas import ProjectPublic, ProjectWrite
from app.projects.store import ProjectStore


class ProjectNotFoundError(Exception):
    """The project does not exist in the server store."""

    def __init__(self, project_id: str) -> None:
        super().__init__("This project no longer exists.")
        self.project_id = project_id


def utc_now() -> datetime:
    return datetime.now(UTC)


def new_project_id() -> str:
    return f"prj_{uuid.uuid4().hex[:16]}"


class ProjectService:
    def __init__(self, store: ProjectStore) -> None:
        self.store = store

    def list_projects(self) -> list[ProjectPublic]:
        return self.store.list_projects()

    def get_project(self, project_id: str) -> ProjectPublic:
        project = self.store.get_project(project_id)
        if project is None:
            raise ProjectNotFoundError(project_id)
        return project

    def create_project(self, payload: ProjectWrite) -> ProjectPublic:
        now = utc_now()
        project = ProjectPublic(
            id=new_project_id(),
            name=payload.name,
            description=payload.description,
            app_type=payload.app_type,
            environment=payload.environment,
            connection_id=None,
            status="active",
            created_at=now,
            updated_at=now,
            archived_at=None,
            is_sample=False,
        )
        return self.store.insert(project)

    def update_project(self, project_id: str, payload: ProjectWrite) -> ProjectPublic:
        existing = self.get_project(project_id)
        updated = existing.model_copy(
            update={
                "name": payload.name,
                "description": payload.description,
                "app_type": payload.app_type,
                "environment": payload.environment,
                "updated_at": utc_now(),
            }
        )
        return self.store.update(updated)

    def archive_project(self, project_id: str) -> ProjectPublic:
        existing = self.get_project(project_id)
        now = utc_now()
        updated = existing.model_copy(
            update={"status": "archived", "archived_at": now, "updated_at": now}
        )
        return self.store.update(updated)

    def restore_project(self, project_id: str) -> ProjectPublic:
        existing = self.get_project(project_id)
        updated = existing.model_copy(
            update={"status": "active", "archived_at": None, "updated_at": utc_now()}
        )
        return self.store.update(updated)

    def set_connection(self, project_id: str, connection_id: str | None) -> ProjectPublic:
        self.get_project(project_id)
        cleaned = connection_id.strip() if connection_id else None
        updated = self.store.set_connection(project_id, cleaned or None)
        if updated is None:
            raise ProjectNotFoundError(project_id)
        return updated

    def clear_connection(self, connection_id: str) -> int:
        """Unlink every project that used a deleted connection. Returns the count."""
        return self.store.clear_connection(connection_id)

    def delete_project(self, project_id: str) -> None:
        if not self.store.delete(project_id):
            raise ProjectNotFoundError(project_id)
