"""API route tests for connection management (no real network requests)."""

from __future__ import annotations

import logging

import httpx
import pytest
from fastapi.testclient import TestClient

from app.api.dependencies import get_connection_service, get_project_service
from app.connections.crypto import SecretCipher
from app.connections.schemas import ErrorCode
from app.connections.schemas import TestResult as NormalizedResult
from app.connections.service import ConnectionService, SlidingWindowRateLimiter
from app.connections.store import ConnectionStore
from app.main import app
from app.projects.service import ProjectService
from app.projects.store import ProjectStore
from tests.conftest import fake_resolver

OPENAI_OK = {"choices": [{"message": {"content": "pong"}}]}


class Recorder:
    def __init__(self, handler) -> None:
        self.handler = handler
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        return self.handler(request)


def responder(request: httpx.Request) -> httpx.Response:
    auth = request.headers.get("authorization", "")
    if "sk-bad" in auth:
        return httpx.Response(401, json={"error": {"message": "Incorrect API key provided"}})
    if "sk-slow" in auth:
        raise httpx.ReadTimeout("simulated timeout", request=request)
    if request.url.host == "custom.example.test":
        return httpx.Response(200, json={"data": {"answer": "42"}})
    return httpx.Response(200, json=OPENAI_OK)


def build_service(
    tmp_path,
    *,
    rate_limit: int = 100,
) -> tuple[ConnectionService, Recorder, ConnectionStore]:
    store = ConnectionStore(
        tmp_path / "api-connections.db", SecretCipher(SecretCipher.generate_key())
    )
    handler = Recorder(responder)
    service = ConnectionService(
        store,
        resolver=fake_resolver,
        transport=httpx.MockTransport(handler),
        rate_limiter=SlidingWindowRateLimiter(limit=rate_limit, window_seconds=60),
    )
    return service, handler, store


@pytest.fixture
def api(tmp_path):
    service, handler, store = build_service(tmp_path)
    project_service = ProjectService(ProjectStore(tmp_path / "veritas.db"))
    app.dependency_overrides[get_connection_service] = lambda: service
    app.dependency_overrides[get_project_service] = lambda: project_service
    with TestClient(app) as client:
        yield client, handler, store
    app.dependency_overrides.clear()


def openai_payload(**overrides) -> dict:
    return {
        "name": "OpenAI production",
        "provider": "openai",
        "endpoint": "https://api.openai.com/v1/chat/completions",
        "api_key": "sk-api-secret",
        **overrides,
    }


def test_create_list_get_update_delete_flow(api, caplog: pytest.LogCaptureFixture) -> None:
    client, handler, store = api
    caplog.set_level(logging.DEBUG)

    created_response = client.post(
        "/api/v1/connections",
        json=openai_payload(headers=[{"name": "X-Team", "value": "team-secret-value"}]),
    )
    assert created_response.status_code == 201
    created = created_response.json()
    connection_id = created["id"]

    # Secrets never reach the browser.
    assert "api_key" not in created
    assert created["has_api_key"] is True
    assert "sk-api-secret" not in created_response.text
    assert "team-secret-value" not in created_response.text
    assert created["headers"] == [{"name": "X-Team", "has_value": True}]
    assert created["provider_label"] == "OpenAI API"
    assert created["status"] == "untested"
    assert created["uses_mock_adapter"] is False
    assert "sk-api-secret" not in caplog.text
    assert "team-secret-value" not in caplog.text

    # Credentials are not stored in plain text.
    assert b"sk-api-secret" not in store.db_path.read_bytes()
    assert b"team-secret-value" not in store.db_path.read_bytes()

    listed = client.get("/api/v1/connections").json()
    assert [item["id"] for item in listed] == [connection_id]
    assert "sk-api-secret" not in client.get("/api/v1/connections").text

    fetched = client.get(f"/api/v1/connections/{connection_id}")
    assert fetched.status_code == 200
    assert fetched.json()["id"] == connection_id

    # Update without an API key keeps the stored key and header value.
    updated = client.put(
        f"/api/v1/connections/{connection_id}",
        json=openai_payload(
            name="OpenAI renamed",
            api_key="",
            headers=[{"name": "X-Team", "value": ""}],
        ),
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["name"] == "OpenAI renamed"
    assert body["has_api_key"] is True

    test_response = client.post(f"/api/v1/connections/{connection_id}/test")
    assert test_response.status_code == 200
    result = NormalizedResult.model_validate(test_response.json())
    assert result.ok is True
    assert result.code == ErrorCode.ok
    assert result.output_preview == "pong"
    assert "sk-api-secret" not in test_response.text
    assert "sk-api-secret" not in caplog.text

    sent = handler.requests[0]
    assert sent.headers["authorization"] == "Bearer sk-api-secret"
    assert sent.headers["x-team"] == "team-secret-value"

    after_test = client.get(f"/api/v1/connections/{connection_id}").json()
    assert after_test["status"] == "connected"
    assert after_test["last_test"]["ok"] is True

    # Editing resets the status until the new configuration is tested.
    edited = client.put(
        f"/api/v1/connections/{connection_id}",
        json=openai_payload(name="OpenAI renamed again"),
    ).json()
    assert edited["status"] == "untested"
    assert edited["last_test"] is None

    deleted = client.delete(f"/api/v1/connections/{connection_id}")
    assert deleted.status_code == 204
    assert client.get(f"/api/v1/connections/{connection_id}").status_code == 404
    assert client.delete(f"/api/v1/connections/{connection_id}").status_code == 404
    assert client.get("/api/v1/connections").json() == []


def test_invalid_key_returns_failed_status_and_clear_error(api) -> None:
    client, _, _ = api
    created = client.post("/api/v1/connections", json=openai_payload(api_key="sk-bad-key")).json()
    response = client.post(f"/api/v1/connections/{created['id']}/test")
    assert response.status_code == 200
    result = NormalizedResult.model_validate(response.json())
    assert result.ok is False
    assert result.status == "error"
    assert result.code == ErrorCode.invalid_credentials
    assert result.http_status == 401
    assert "401" in result.message
    assert "sk-bad-key" not in response.text

    stored = client.get(f"/api/v1/connections/{created['id']}").json()
    assert stored["status"] == "failed"
    assert stored["last_test"]["code"] == "invalid_credentials"


def test_timeout_returns_normalized_timeout(api) -> None:
    client, _, _ = api
    created = client.post(
        "/api/v1/connections", json=openai_payload(api_key="sk-slow-key", timeout_seconds=2)
    ).json()
    response = client.post(f"/api/v1/connections/{created['id']}/test")
    assert response.status_code == 200
    result = NormalizedResult.model_validate(response.json())
    assert result.ok is False
    assert result.code == ErrorCode.timeout
    assert "2 seconds" in result.message
    assert result.is_mock is False


def test_malformed_response_is_normalized(api) -> None:
    client, _, _ = api
    created = client.post(
        "/api/v1/connections",
        json={
            "name": "Custom API",
            "provider": "custom_rest",
            "endpoint": "https://custom.example.test/api",
            "api_key": "rest-secret",
            "response_path": "data.missing_field",
        },
    ).json()
    response = client.post(f"/api/v1/connections/{created['id']}/test")
    assert response.status_code == 200
    result = NormalizedResult.model_validate(response.json())
    assert result.ok is False
    assert result.code == ErrorCode.malformed_response
    assert "missing_field" in result.message
    assert "rest-secret" not in response.text


def test_unsupported_provider_and_invalid_configs_return_422(api) -> None:
    client, _, _ = api

    unsupported = client.post("/api/v1/connections", json=openai_payload(provider="anthropic"))
    assert unsupported.status_code == 422
    assert "provider" in unsupported.json()["errors"]

    for endpoint in (
        "https://127.0.0.1/v1",
        "https://10.0.0.5/v1",
        "https://169.254.169.254/latest/meta-data",
        "http://api.openai.com/v1",
    ):
        blocked = client.post(
            "/api/v1/connections",
            json=openai_payload(endpoint=endpoint),
        )
        assert blocked.status_code == 422
        assert "endpoint" in blocked.json()["errors"]

    no_key = client.post("/api/v1/connections", json=openai_payload(api_key=None))
    assert no_key.status_code == 422
    assert "api_key" in no_key.json()["errors"]

    bad_timeout = client.post("/api/v1/connections", json=openai_payload(timeout_seconds=999))
    assert bad_timeout.status_code == 422
    assert "timeout_seconds" in bad_timeout.json()["errors"]

    bad_auth = client.post("/api/v1/connections", json=openai_payload(auth_type="query_param"))
    assert bad_auth.status_code == 422
    assert "auth_type" in bad_auth.json()["errors"]

    bad_body = client.post(
        "/api/v1/connections",
        json=openai_payload(api_key="sk-never-echoed", body_template='{"bad": '),
    )
    assert bad_body.status_code == 422
    assert "body_template" in bad_body.json()["errors"]
    assert "sk-never-echoed" not in bad_body.text

    forbidden_header = client.post(
        "/api/v1/connections",
        json=openai_payload(headers=[{"name": "Host", "value": "internal.test"}]),
    )
    assert forbidden_header.status_code == 422
    assert "headers" in forbidden_header.json()["errors"]

    # Unknown fields are rejected (no silent extra options).
    unknown = client.post("/api/v1/connections", json=openai_payload(follow_redirects=True))
    assert unknown.status_code == 422


def test_mock_adapter_api_is_labeled_and_never_sends_requests(api) -> None:
    client, handler, _ = api
    created_response = client.post(
        "/api/v1/connections",
        json={"name": "Local mock", "provider": "mock", "endpoint": "mock://success"},
    )
    assert created_response.status_code == 201
    created = created_response.json()
    assert created["uses_mock_adapter"] is True
    assert created["provider_label"] == "Mock adapter (development only)"
    assert created["has_api_key"] is False

    response = client.post(f"/api/v1/connections/{created['id']}/test")
    assert response.status_code == 200
    result = NormalizedResult.model_validate(response.json())
    assert result.ok is True
    assert result.is_mock is True
    assert "No real request was sent" in result.message
    assert handler.requests == []

    for scenario, expected_code in (
        ("invalid-key", ErrorCode.invalid_credentials),
        ("timeout", ErrorCode.timeout),
        ("malformed", ErrorCode.malformed_response),
    ):
        created = client.post(
            "/api/v1/connections",
            json={"name": f"Mock {scenario}", "provider": "mock", "endpoint": f"mock://{scenario}"},
        ).json()
        result = NormalizedResult.model_validate(
            client.post(f"/api/v1/connections/{created['id']}/test").json()
        )
        assert result.ok is False
        assert result.code == expected_code
        assert result.is_mock is True
    assert handler.requests == []


def test_test_endpoint_rate_limit_returns_normalized_429(tmp_path) -> None:
    service, _, _ = build_service(tmp_path, rate_limit=1)
    app.dependency_overrides[get_connection_service] = lambda: service
    try:
        with TestClient(app) as client:
            created = client.post(
                "/api/v1/connections",
                json={"name": "Local mock", "provider": "mock", "endpoint": "mock://success"},
            ).json()
            first = client.post(f"/api/v1/connections/{created['id']}/test")
            second = client.post(f"/api/v1/connections/{created['id']}/test")
            assert first.status_code == 200
            assert first.json()["ok"] is True
            assert second.status_code == 429
            result = NormalizedResult.model_validate(second.json())
            assert result.ok is False
            assert result.code == ErrorCode.rate_limited
            assert result.is_mock is True
            assert int(second.headers["Retry-After"]) >= 1
    finally:
        app.dependency_overrides.clear()


def test_delete_connection_clears_project_links_on_server(tmp_path) -> None:
    service, _, _ = build_service(tmp_path)
    project_store = ProjectStore(tmp_path / "veritas.db")
    project_service = ProjectService(project_store)
    app.dependency_overrides[get_connection_service] = lambda: service
    app.dependency_overrides[get_project_service] = lambda: project_service
    try:
        with TestClient(app) as client:
            created = client.post(
                "/api/v1/connections",
                json={"name": "Sandbox", "provider": "mock", "endpoint": "mock://success"},
            ).json()
            project_id = "prj_sample_support"
            linked = client.put(
                f"/api/v1/projects/{project_id}/connection",
                json={"connectionId": created["id"]},
            )
            assert linked.status_code == 200

            deleted = client.delete(f"/api/v1/connections/{created['id']}")
            assert deleted.status_code == 204
            project = client.get(f"/api/v1/projects/{project_id}").json()
            assert project["connectionId"] is None
            assert project_store.get_project(project_id).connection_id is None
    finally:
        app.dependency_overrides.clear()


def test_unknown_connection_returns_404(api) -> None:
    client, _, _ = api
    assert client.get("/api/v1/connections/conn_missing").status_code == 404
    assert client.put("/api/v1/connections/conn_missing", json=openai_payload()).status_code == 404
    assert client.post("/api/v1/connections/conn_missing/test").status_code == 404


def test_health_endpoint_still_works(api) -> None:
    client, _, _ = api
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
