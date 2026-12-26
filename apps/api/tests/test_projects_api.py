"""API tests for project storage (Phase 04)."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.api.dependencies import get_connection_service, get_project_service
from app.connections.crypto import SecretCipher
from app.connections.schemas import ConnectionWrite
from app.connections.store import ConnectionStore
from app.main import app
from app.projects.service import ProjectService
from app.projects.store import ProjectStore
from tests.conftest import make_service


@pytest.fixture
def api(tmp_path):
    store = ProjectStore(tmp_path / "projects.db")
    service = ProjectService(store)
    connection_store = ConnectionStore(
        tmp_path / "connections.db", SecretCipher(SecretCipher.generate_key())
    )
    connection_service = make_service(connection_store)
    app.dependency_overrides[get_project_service] = lambda: service
    app.dependency_overrides[get_connection_service] = lambda: connection_service
    with TestClient(app) as client:
        yield client, connection_service
    app.dependency_overrides.clear()


def payload(**overrides) -> dict:
    return {
        "name": "Billing Copilot",
        "description": "A chat assistant that answers invoice and billing questions.",
        "appType": "Chat assistant",
        "environment": "Staging",
        **overrides,
    }


def test_seeded_projects_are_listed(api) -> None:
    client, _ = api
    response = client.get("/api/v1/projects")
    assert response.status_code == 200
    projects = response.json()
    assert len(projects) == 4
    by_id = {item["id"]: item for item in projects}
    assert by_id["prj_sample_support"]["isSample"] is True
    assert by_id["prj_sample_support"]["connectionId"] is None
    assert by_id["prj_sample_legacy_faq"]["status"] == "archived"
    assert "connection_id" not in by_id["prj_sample_support"]


def test_project_crud_and_connection_link(api) -> None:
    client, connection_service = api
    created = client.post("/api/v1/projects", json=payload())
    assert created.status_code == 201
    project = created.json()
    project_id = project["id"]
    assert project["status"] == "active"
    assert project["connectionId"] is None
    assert project["isSample"] is False

    fetched = client.get(f"/api/v1/projects/{project_id}")
    assert fetched.status_code == 200
    assert fetched.json()["name"] == "Billing Copilot"

    updated = client.put(
        f"/api/v1/projects/{project_id}",
        json=payload(name="Billing Assistant", environment="Production"),
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Billing Assistant"
    assert updated.json()["environment"] == "Production"

    connection_id = connection_service.create_connection(
        ConnectionWrite.model_validate(
            {"name": "Sandbox", "provider": "mock", "endpoint": "mock://success"}
        )
    ).id
    linked = client.put(
        f"/api/v1/projects/{project_id}/connection",
        json={"connectionId": connection_id},
    )
    assert linked.status_code == 200
    assert linked.json()["connectionId"] == connection_id

    # Linking a connection that does not exist is rejected.
    missing_link = client.put(
        f"/api/v1/projects/{project_id}/connection",
        json={"connectionId": "conn_missing"},
    )
    assert missing_link.status_code == 404
    assert client.get(f"/api/v1/projects/{project_id}").json()["connectionId"] == connection_id

    unlinked = client.put(
        f"/api/v1/projects/{project_id}/connection",
        json={"connectionId": None},
    )
    assert unlinked.json()["connectionId"] is None

    archived = client.post(f"/api/v1/projects/{project_id}/archive")
    assert archived.status_code == 200
    assert archived.json()["status"] == "archived"
    assert archived.json()["archivedAt"] is not None

    restored = client.post(f"/api/v1/projects/{project_id}/restore")
    assert restored.json()["status"] == "active"
    assert restored.json()["archivedAt"] is None

    deleted = client.delete(f"/api/v1/projects/{project_id}")
    assert deleted.status_code == 204
    assert client.get(f"/api/v1/projects/{project_id}").status_code == 404
    assert client.delete(f"/api/v1/projects/{project_id}").status_code == 404


def test_project_validation_errors(api) -> None:
    client, _ = api
    short_name = client.post("/api/v1/projects", json=payload(name="A"))
    assert short_name.status_code == 422
    assert "name" in short_name.json()["errors"]

    for field, value in (
        ("appType", "Spreadsheet"),
        ("environment", "Moon base"),
    ):
        bad = client.post("/api/v1/projects", json=payload(**{field: value}))
        assert bad.status_code == 422
        assert field in bad.json()["errors"]

    unknown = client.post("/api/v1/projects", json=payload(owner="me"))
    assert unknown.status_code == 422


def test_unknown_project_returns_404(api) -> None:
    client, _ = api
    assert client.get("/api/v1/projects/prj_missing").status_code == 404
    assert client.put("/api/v1/projects/prj_missing", json=payload()).status_code == 404
    assert client.post("/api/v1/projects/prj_missing/archive").status_code == 404
    assert client.post("/api/v1/projects/prj_missing/restore").status_code == 404
    assert (
        client.put(
            "/api/v1/projects/prj_missing/connection", json={"connectionId": None}
        ).status_code
        == 404
    )
