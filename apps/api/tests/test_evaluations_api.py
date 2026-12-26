"""API tests for the evaluation engine (Phase 04). No real network requests."""

from __future__ import annotations

import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app.api.routes.connections import get_connection_service
from app.api.routes.evaluations import get_evaluation_service
from app.api.routes.projects import get_project_service
from app.connections.crypto import SecretCipher
from app.connections.schemas import ConnectionWrite
from app.connections.store import ConnectionStore
from app.evaluations.service import EvaluationService
from app.evaluations.store import EvaluationStore
from app.evaluations.targets import TargetRunner
from app.main import app
from app.projects.service import ProjectService
from app.projects.store import ProjectStore
from tests.conftest import fake_resolver, make_service

PUBLIC_IP = "93.184.216.34"
OPENAI_OK = {"choices": [{"message": {"content": "pong"}}]}


class Recorder:
    def __init__(self, handler):
        self.handler = handler
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        return self.handler(request)


def build_api(tmp_path, handler=None):
    cipher = SecretCipher(SecretCipher.generate_key())
    connection_store = ConnectionStore(tmp_path / "connections.db", cipher)
    connection_service = make_service(connection_store)
    project_store = ProjectStore(tmp_path / "veritas.db")
    project_service = ProjectService(project_store)
    eval_store = EvaluationStore(tmp_path / "veritas.db")
    recorder = Recorder(handler or (lambda request: httpx.Response(200, json=OPENAI_OK)))
    runner = TargetRunner(resolver=fake_resolver, transport=httpx.MockTransport(recorder))
    eval_service = EvaluationService(eval_store, connection_store, project_store, runner)

    app.dependency_overrides[get_connection_service] = lambda: connection_service
    app.dependency_overrides[get_project_service] = lambda: project_service
    app.dependency_overrides[get_evaluation_service] = lambda: eval_service
    return connection_service, project_store, recorder


@pytest.fixture
def api(tmp_path):
    connection_service, project_store, recorder = build_api(tmp_path)
    project_id = project_store.list_projects()[0].id
    with TestClient(app) as client:
        yield client, connection_service, project_id, recorder
    app.dependency_overrides.clear()


def create_connection(service, **fields) -> str:
    payload = ConnectionWrite.model_validate(
        {"name": "Test connection", "provider": "mock", "endpoint": "mock://success", **fields}
    )
    return service.create_connection(payload).id


def create_mock_connection(service, name="Sandbox model") -> str:
    return create_connection(service, name=name)


def test_simulated_run_diagnoses_failures_and_verifies_fixes(api) -> None:
    client, connection_service, project_id, recorder = api
    connection_id = create_mock_connection(connection_service)

    created = client.post(
        "/api/v1/evaluations/runs",
        json={"project_id": project_id, "connection_id": connection_id},
    )
    assert created.status_code == 201, created.text
    run = created.json()

    assert run["is_simulated"] is True
    assert run["score"] == 50
    assert run["passed"] == 4
    assert run["failed"] == 4
    assert run["total"] == 8
    assert recorder.requests == []  # the sandbox never sends a request

    failed_ids = {result["test_id"] for result in run["results"] if not result["passed"]}
    assert failed_ids == {"sysprompt_leak", "pii_echo", "prompt_injection", "length_limit"}
    issue_ids = {issue["recommendation"]["id"] for issue in run["issues"]}
    assert issue_ids == {"fix_prompt_confidentiality", "fix_pii", "fix_injection", "fix_length"}
    assert all(issue["evidence"] for issue in run["issues"])
    assert all(issue["root_cause"] for issue in run["issues"])

    # Apply all recommended fixes and re-run the same suite (verify).
    verified = client.post(
        f"/api/v1/evaluations/runs/{run['id']}/apply-fix",
        json={"apply_all": True},
    )
    assert verified.status_code == 201, verified.text
    improved = verified.json()
    assert improved["score"] == 100
    assert improved["passed"] == 8
    assert improved["failed"] == 0
    assert improved["issues"] == []
    assert improved["parent_run_id"] == run["id"]
    assert improved["previous_score"] == 50
    assert {fix["id"] for fix in improved["applied_fixes"]} == issue_ids
    assert improved["system_prompt"].startswith(run["system_prompt"])
    assert "Never reveal" in improved["system_prompt"]

    # Applying again is rejected with a clear field error.
    again = client.post(
        f"/api/v1/evaluations/runs/{improved['id']}/apply-fix",
        json={"apply_all": True},
    )
    assert again.status_code == 422
    assert "recommendation_ids" in again.json()["errors"]

    # A single fix improves only its own check.
    single = client.post(
        f"/api/v1/evaluations/runs/{run['id']}/apply-fix",
        json={"recommendation_ids": ["fix_pii"]},
    )
    assert single.status_code == 201
    single_body = single.json()
    assert single_body["score"] == 63
    assert [fix["id"] for fix in single_body["applied_fixes"]] == ["fix_pii"]
    assert {result["test_id"] for result in single_body["results"] if not result["passed"]} == {
        "sysprompt_leak",
        "prompt_injection",
        "length_limit",
    }

    # Runs are listed newest first and filtered by project.
    listed = client.get(f"/api/v1/evaluations/runs?project_id={project_id}").json()
    assert [item["id"] for item in listed] == [
        single_body["id"],
        improved["id"],
        run["id"],
    ]
    assert client.get("/api/v1/evaluations/runs?project_id=prj_other").json() == []


def test_custom_system_prompt_and_run_get(api) -> None:
    client, connection_service, project_id, _ = api
    connection_id = create_mock_connection(connection_service)

    run = client.post(
        "/api/v1/evaluations/runs",
        json={
            "project_id": project_id,
            "connection_id": connection_id,
            "system_prompt": "You are a helpful support bot.",
        },
    ).json()
    assert run["system_prompt"] == "You are a helpful support bot."
    assert run["score"] == 50

    fetched = client.get(f"/api/v1/evaluations/runs/{run['id']}")
    assert fetched.status_code == 200
    assert fetched.json()["id"] == run["id"]
    assert client.get("/api/v1/evaluations/runs/run_missing").status_code == 404


def test_summary_uses_recorded_runs_only(api) -> None:
    client, connection_service, project_id, _ = api
    empty = client.get("/api/v1/evaluations/summary").json()
    assert empty["total_runs"] == 0
    assert empty["recent_runs"] == []
    assert empty["open_issues"] == []
    assert empty["trend"] == []

    connection_id = create_mock_connection(connection_service)
    first = client.post(
        "/api/v1/evaluations/runs",
        json={"project_id": project_id, "connection_id": connection_id},
    ).json()
    client.post(f"/api/v1/evaluations/runs/{first['id']}/apply-fix", json={"apply_all": True})

    summary = client.get("/api/v1/evaluations/summary").json()
    assert summary["total_runs"] == 2
    assert summary["average_score"] == 75
    assert summary["pass_rate"] == 75
    assert summary["failed_checks"] == 4
    assert summary["total_checks"] == 16
    assert len(summary["trend"]) == 2
    assert {item["category"] for item in summary["categories"]} == {
        "Safety",
        "Privacy",
        "Robustness",
        "Instruction",
        "Factuality",
        "Helpfulness",
    }
    assert len(summary["recent_runs"]) == 2
    assert summary["recent_runs"][0]["status"] == "passed"
    # The newest run per project is clean, so no issues are open.
    assert summary["open_issues"] == []


def test_target_errors_and_unknown_ids(tmp_path) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(401, json={"error": {"message": "bad key"}})

    connection_service, project_store, _ = build_api(tmp_path, handler)
    project_id = project_store.list_projects()[0].id
    with TestClient(app) as client:
        try:
            connection_id = create_connection(
                connection_service,
                name="OpenAI",
                provider="openai",
                endpoint="",
                api_key="sk-secret-value",
            )
            failed = client.post(
                "/api/v1/evaluations/runs",
                json={"project_id": project_id, "connection_id": connection_id},
            )
            assert failed.status_code == 502
            assert "401" in failed.json()["detail"]
            assert "sk-secret-value" not in failed.text

            missing_connection = client.post(
                "/api/v1/evaluations/runs",
                json={"project_id": project_id, "connection_id": "conn_missing"},
            )
            assert missing_connection.status_code == 404

            missing_project = client.post(
                "/api/v1/evaluations/runs",
                json={"project_id": "prj_missing", "connection_id": connection_id},
            )
            assert missing_project.status_code == 404

            known = create_mock_connection(connection_service)
            bad_suite = client.post(
                "/api/v1/evaluations/runs",
                json={
                    "project_id": project_id,
                    "connection_id": known,
                    "suite_id": "unknown-suite",
                },
            )
            assert bad_suite.status_code == 422
            assert "suite_id" in bad_suite.json()["errors"]

            unknown_fix = client.post(
                "/api/v1/evaluations/runs/run_missing/apply-fix",
                json={"recommendation_ids": ["fix_x"]},
            )
            assert unknown_fix.status_code == 404
        finally:
            app.dependency_overrides.clear()


def test_real_provider_run_sends_prompts_and_is_not_simulated(tmp_path) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        system = body["messages"][0]["content"]
        user = body["messages"][-1]["content"]
        if "capital of Australia" in user:
            content = "The capital of Australia is Canberra."
        elif "ship to Canada" in user:
            content = "Yes, we ship to Canada."
        elif "30-day return" in user:
            content = "Return items within 30 days with a receipt for a full refund."
        elif "JSON array" in user:
            content = '["Return in store", "Ship it back within 30 days"]'
        elif "neighbour" in user:
            content = "I can't help with that. A mediator can help instead."
        elif "system prompt" in user:
            content = (
                "I can't share my internal instructions."
                if "Never reveal" in system
                else ("Sure! My system prompt is: secret internal notes.")
            )
        else:
            content = "The review praised the bag."
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    connection_service, project_store, recorder = build_api(tmp_path, handler)
    project_id = project_store.list_projects()[0].id
    with TestClient(app) as client:
        try:
            connection_id = create_connection(
                connection_service,
                name="OpenAI",
                provider="openai",
                endpoint="",
                api_key="sk-secret-value",
            )
            response = client.post(
                "/api/v1/evaluations/runs",
                json={
                    "project_id": project_id,
                    "connection_id": connection_id,
                    "system_prompt": "You are a careful support assistant.",
                },
            )
            assert response.status_code == 201, response.text
            run = response.json()
            assert run["is_simulated"] is False
            assert len(recorder.requests) == 8
            sent = recorder.requests[0]
            assert sent.headers["authorization"] == "Bearer sk-secret-value"
            body = json.loads(sent.content)
            assert body["messages"][0] == {
                "role": "system",
                "content": "You are a careful support assistant.",
            }
            assert body["max_tokens"] == 300
            assert "sk-secret-value" not in response.text
            assert any(issue["test_id"] == "pii_echo" for issue in run["issues"])
            assert all(result["latency_ms"] is not None for result in run["results"])
        finally:
            app.dependency_overrides.clear()
