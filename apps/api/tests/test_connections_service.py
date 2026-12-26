"""Connection test service tests with a mock HTTP transport (no real network)."""

from __future__ import annotations

import httpx
import pytest

from app.connections.errors import (
    ConfigValidationError,
    RateLimitExceededError,
    UnsupportedProviderError,
)
from app.connections.schemas import ConnectionWrite, ErrorCode
from app.connections.service import ConnectionService
from app.connections.store import ConnectionStore
from tests.conftest import fake_resolver, make_service

PUBLIC_IP = "93.184.216.34"
OPENAI_OK = {"choices": [{"message": {"content": "pong"}}]}
GEMINI_OK = {"candidates": [{"content": {"parts": [{"text": "gemini pong"}]}}]}


class Recorder:
    """Collects requests and answers with a handler. No real network traffic."""

    def __init__(self, handler) -> None:
        self.handler = handler
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        return self.handler(request)


def write(provider: str, **overrides) -> ConnectionWrite:
    return ConnectionWrite.model_validate(
        {"name": "Test connection", "provider": provider, **overrides}
    )


def openai_ok(service: ConnectionService, **overrides) -> str:
    created = service.create_connection(write("openai", api_key="sk-test-secret", **overrides))
    return created.id


# ----- CRUD and secrets ----------------------------------------------------


def test_create_returns_public_configuration_without_secrets(store: ConnectionStore) -> None:
    handler = Recorder(lambda request: httpx.Response(200, json=OPENAI_OK))
    service = make_service(store, handler)
    created = service.create_connection(
        write(
            "openai",
            api_key="sk-never-shown",
            headers=[{"name": "X-Team", "value": "team-secret"}],
        )
    )

    dumped = created.model_dump_json()
    assert "sk-never-shown" not in dumped
    assert "team-secret" not in dumped
    assert created.has_api_key is True
    assert created.uses_mock_adapter is False
    assert created.status.value == "untested"
    assert created.last_test is None
    assert created.headers[0].name == "X-Team"
    assert created.headers[0].has_value is True
    assert created.provider_label == "OpenAI API"
    assert handler.requests == []

    db_bytes = store.db_path.read_bytes()
    assert b"sk-never-shown" not in db_bytes
    assert b"team-secret" not in db_bytes


def test_update_without_api_key_keeps_stored_key_and_headers(
    store: ConnectionStore,
) -> None:
    handler = Recorder(lambda request: httpx.Response(200, json=OPENAI_OK))
    service = make_service(store, handler)
    created = service.create_connection(
        write(
            "openai",
            api_key="sk-original",
            headers=[{"name": "X-Team", "value": "alpha"}],
        )
    )

    updated = service.update_connection(
        created.id,
        write(
            "openai",
            name="Renamed connection",
            api_key=None,
            headers=[{"name": "X-Team", "value": ""}, {"name": "X-New", "value": "beta"}],
        ),
    )
    assert updated.name == "Renamed connection"
    assert updated.has_api_key is True
    assert updated.status.value == "untested"

    result = service.test_connection(created.id)
    assert result.ok is True
    sent = handler.requests[0]
    assert sent.headers["authorization"] == "Bearer sk-original"
    assert sent.headers["x-team"] == "alpha"
    assert sent.headers["x-new"] == "beta"


def test_update_rejects_blank_value_for_a_new_header(store: ConnectionStore) -> None:
    service = make_service(store, handler=lambda request: httpx.Response(200, json=OPENAI_OK))
    created = service.create_connection(write("openai", api_key="sk-original"))
    with pytest.raises(ConfigValidationError) as exc_info:
        service.update_connection(
            created.id,
            write("openai", headers=[{"name": "X-New", "value": ""}]),
        )
    assert "headers" in exc_info.value.field_errors


def test_update_resets_test_status(store: ConnectionStore) -> None:
    service = make_service(store, handler=lambda request: httpx.Response(200, json=OPENAI_OK))
    created = service.create_connection(write("openai", api_key="sk-test-secret"))
    assert service.test_connection(created.id).ok is True
    assert service.get_connection(created.id).status.value == "connected"

    updated = service.update_connection(
        created.id,
        write("openai", endpoint="https://api.openai.com/v1/chat/completions"),
    )
    assert updated.status.value == "untested"
    assert updated.last_test is None


def test_update_drops_key_when_auth_becomes_none(store: ConnectionStore) -> None:
    service = make_service(store, handler=lambda request: httpx.Response(200, json=OPENAI_OK))
    created = service.create_connection(
        write(
            "openai_compatible",
            endpoint="https://api.example.test/v1/chat/completions",
            api_key="sk-compatible",
        )
    )
    updated = service.update_connection(
        created.id,
        write(
            "openai_compatible",
            endpoint="https://api.example.test/v1/chat/completions",
            auth_type="none",
            api_key="sk-compatible",
        ),
    )
    assert updated.has_api_key is False


def test_delete_removes_the_connection(store: ConnectionStore) -> None:
    from app.connections.errors import ConnectionNotFoundError

    service = make_service(store, handler=lambda request: httpx.Response(200, json=OPENAI_OK))
    created = service.create_connection(write("openai", api_key="sk-test-secret"))
    service.delete_connection(created.id)
    with pytest.raises(ConnectionNotFoundError):
        service.get_connection(created.id)
    with pytest.raises(ConnectionNotFoundError):
        service.test_connection(created.id)


# ----- create validation ---------------------------------------------------


def test_create_blocks_private_and_insecure_endpoints(store: ConnectionStore) -> None:
    service = make_service(store, handler=lambda request: httpx.Response(200, json=OPENAI_OK))
    for endpoint in (
        "https://127.0.0.1/api",
        "https://10.1.2.3/api",
        "https://169.254.169.254/latest/meta-data",
        "https://localhost/api",
        "http://api.example.test/api",
    ):
        with pytest.raises(ConfigValidationError) as exc_info:
            service.create_connection(write("custom_rest", endpoint=endpoint, auth_type="none"))
        assert "endpoint" in exc_info.value.field_errors


def test_create_requires_api_key_and_attributes_for_openai(store: ConnectionStore) -> None:
    service = make_service(store, handler=lambda request: httpx.Response(200, json=OPENAI_OK))
    with pytest.raises(ConfigValidationError) as exc_info:
        service.create_connection(write("openai"))
    assert "api_key" in exc_info.value.field_errors

    with pytest.raises(ConfigValidationError) as exc_info:
        service.create_connection(
            write(
                "custom_rest",
                endpoint="https://api.example.test/api",
                headers=[{"name": "Host", "value": "evil.test"}],
                auth_type="bearer",
                api_key="sk-x",
            )
        )
    assert "headers" in exc_info.value.field_errors


# ----- successful tests per provider ---------------------------------------


def test_openai_success(store: ConnectionStore) -> None:
    handler = Recorder(lambda request: httpx.Response(200, json=OPENAI_OK))
    service = make_service(store, handler)
    connection_id = openai_ok(service)

    result = service.test_connection(connection_id)
    assert result.ok is True
    assert result.status == "success"
    assert result.code == ErrorCode.ok
    assert result.http_status == 200
    assert result.is_mock is False
    assert result.output_preview == "pong"
    assert result.latency_ms is not None
    assert "sk-test-secret" not in result.model_dump_json()

    sent = handler.requests[0]
    assert str(sent.url) == "https://api.openai.com/v1/chat/completions"
    assert sent.headers["authorization"] == "Bearer sk-test-secret"
    assert sent.headers["accept"] == "application/json"

    stored = service.get_connection(connection_id)
    assert stored.status.value == "connected"
    assert stored.last_test is not None and stored.last_test.ok is True


def test_gemini_success_with_header_auth(store: ConnectionStore) -> None:
    handler = Recorder(lambda request: httpx.Response(200, json=GEMINI_OK))
    service = make_service(store, handler)
    created = service.create_connection(write("gemini", api_key="gem-secret"))

    result = service.test_connection(created.id)
    assert result.ok is True
    assert result.output_preview == "gemini pong"
    sent = handler.requests[0]
    assert sent.headers["x-goog-api-key"] == "gem-secret"
    assert "authorization" not in sent.headers
    assert sent.url.host == "generativelanguage.googleapis.com"
    assert "contents" in sent.content.decode("utf-8")


def test_gemini_success_with_query_param_auth(store: ConnectionStore) -> None:
    handler = Recorder(lambda request: httpx.Response(200, json=GEMINI_OK))
    service = make_service(store, handler)
    created = service.create_connection(
        write("gemini", api_key="gem-secret", auth_type="query_param")
    )

    result = service.test_connection(created.id)
    assert result.ok is True
    sent = handler.requests[0]
    assert sent.url.params["key"] == "gem-secret"
    assert "gem-secret" not in result.message


def test_openai_compatible_success(store: ConnectionStore) -> None:
    handler = Recorder(lambda request: httpx.Response(200, json=OPENAI_OK))
    service = make_service(store, handler)
    created = service.create_connection(
        write(
            "openai_compatible",
            endpoint="https://api.example.test/v1/chat/completions",
            api_key="sk-compatible-secret",
        )
    )
    result = service.test_connection(created.id)
    assert result.ok is True
    assert handler.requests[0].headers["authorization"] == "Bearer sk-compatible-secret"


def test_custom_rest_success_with_empty_response_path(store: ConnectionStore) -> None:
    handler = Recorder(lambda request: httpx.Response(200, json={"status": "ok"}))
    service = make_service(store, handler)
    created = service.create_connection(
        write(
            "custom_rest",
            endpoint="https://custom.example.test/health?verbose=1",
            api_key="rest-secret",
        )
    )
    result = service.test_connection(created.id)
    assert result.ok is True
    assert result.output_preview == '{"status": "ok"}'
    sent = handler.requests[0]
    assert sent.method == "GET"
    assert sent.headers["authorization"] == "Bearer rest-secret"
    assert sent.url.params["verbose"] == "1"


# ----- normalized error responses ------------------------------------------


def test_invalid_key_returns_invalid_credentials(store: ConnectionStore) -> None:
    handler = Recorder(
        lambda request: httpx.Response(
            401, json={"error": {"message": "Incorrect API key provided: sk-test-secret"}}
        )
    )
    service = make_service(store, handler)
    connection_id = openai_ok(service)

    result = service.test_connection(connection_id)
    assert result.ok is False
    assert result.status == "error"
    assert result.code == ErrorCode.invalid_credentials
    assert result.http_status == 401
    assert "401" in result.message
    assert "sk-test-secret" not in result.message
    assert service.get_connection(connection_id).status.value == "failed"


def test_provider_error_message_is_redacted(store: ConnectionStore) -> None:
    handler = Recorder(
        lambda request: httpx.Response(
            400,
            json={"error": {"message": "Bad key sk-test-secret in request"}},
        )
    )
    service = make_service(store, handler)
    connection_id = openai_ok(service)

    result = service.test_connection(connection_id)
    assert result.ok is False
    assert result.code == ErrorCode.provider_error
    assert result.http_status == 400
    assert "sk-test-secret" not in result.message
    assert "[redacted]" in result.message


def test_timeout_returns_normalized_timeout(store: ConnectionStore) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("simulated timeout", request=request)

    service = make_service(store, handler)
    created = service.create_connection(
        write("openai", api_key="sk-test-secret", timeout_seconds=3)
    )

    result = service.test_connection(created.id)
    assert result.ok is False
    assert result.code == ErrorCode.timeout
    assert "3 seconds" in result.message
    assert result.http_status is None
    assert service.get_connection(created.id).status.value == "failed"


def test_malformed_responses_are_reported(store: ConnectionStore) -> None:
    cases = [
        ("openai", lambda request: httpx.Response(200, text="<html>not json</html>")),
        ("openai", lambda request: httpx.Response(200, json={"choices": []})),
        ("openai", lambda request: httpx.Response(200, text="")),
        (
            "custom_rest",
            lambda request: httpx.Response(200, json={"unexpected": True}),
        ),
    ]
    for provider, responder in cases:
        handler = Recorder(responder)
        service = make_service(store, handler)
        if provider == "openai":
            created = service.create_connection(write("openai", api_key="sk-test-secret"))
        else:
            created = service.create_connection(
                write(
                    "custom_rest",
                    endpoint="https://custom.example.test/api",
                    response_path="data.answer",
                    api_key="rest-secret",
                )
            )
        result = service.test_connection(created.id)
        assert result.ok is False, provider
        assert result.code == ErrorCode.malformed_response, provider
        assert "expected format" in result.message or "not valid JSON" in result.message
        assert result.http_status == 200


def test_connection_failure_is_normalized(store: ConnectionStore) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("connection refused", request=request)

    service = make_service(store, handler)
    created = service.create_connection(write("openai", api_key="sk-test-secret"))
    result = service.test_connection(created.id)
    assert result.ok is False
    assert result.code == ErrorCode.connection_failed


def test_redirects_are_blocked_and_not_followed(store: ConnectionStore) -> None:
    handler = Recorder(
        lambda request: httpx.Response(
            302, headers={"Location": "https://private.example.test/internal"}
        )
    )
    service = make_service(store, handler)
    created = service.create_connection(write("openai", api_key="sk-test-secret"))

    result = service.test_connection(created.id)
    assert result.ok is False
    assert result.code == ErrorCode.redirect_blocked
    assert result.http_status == 302
    assert len(handler.requests) == 1


def test_private_dns_answer_is_blocked_before_any_request(store: ConnectionStore) -> None:
    handler = Recorder(lambda request: httpx.Response(200, json=OPENAI_OK))
    service = make_service(store, handler)
    created = service.create_connection(
        write(
            "custom_rest",
            endpoint="https://private.example.test/api",
            auth_type="none",
        )
    )
    result = service.test_connection(created.id)
    assert result.ok is False
    assert result.code == ErrorCode.blocked_destination
    assert handler.requests == []


def test_mixed_public_and_private_dns_answers_are_blocked(
    store: ConnectionStore,
) -> None:
    handler = Recorder(lambda request: httpx.Response(200, json=OPENAI_OK))
    service = make_service(store, handler)
    created = service.create_connection(
        write(
            "custom_rest",
            endpoint="https://mixed.example.test/api",
            auth_type="none",
        )
    )
    result = service.test_connection(created.id)
    assert result.code == ErrorCode.blocked_destination
    assert handler.requests == []


def test_unresolvable_host_returns_connection_failed(store: ConnectionStore) -> None:
    service = make_service(store, handler=lambda request: httpx.Response(200, json=OPENAI_OK))
    created = service.create_connection(
        write(
            "custom_rest",
            endpoint="https://unknown.example.test/api",
            auth_type="none",
        )
    )
    result = service.test_connection(created.id)
    assert result.ok is False
    assert result.code == ErrorCode.connection_failed
    assert "could not be resolved" in result.message


def test_provider_rate_limit_and_server_error(store: ConnectionStore) -> None:
    for status_code, expected_code in (
        (429, ErrorCode.rate_limited),
        (404, ErrorCode.provider_error),
        (500, ErrorCode.provider_error),
    ):
        handler = Recorder(lambda request, code=status_code: httpx.Response(code, json={}))
        service = make_service(store, handler)
        connection_id = openai_ok(service)
        result = service.test_connection(connection_id)
        assert result.ok is False
        assert result.code == expected_code
        assert result.http_status == status_code


def test_unsupported_provider_returns_normalized_error(
    store: ConnectionStore, monkeypatch: pytest.MonkeyPatch
) -> None:
    service = make_service(store, handler=lambda request: httpx.Response(200, json=OPENAI_OK))
    connection_id = openai_ok(service)

    def raise_unsupported(provider):
        raise UnsupportedProviderError(str(provider))

    monkeypatch.setattr("app.connections.service.get_adapter", raise_unsupported)
    result = service.test_connection(connection_id)
    assert result.ok is False
    assert result.code == ErrorCode.unsupported_provider
    assert result.is_mock is False


# ----- mock adapter (development only) --------------------------------------


@pytest.mark.parametrize(
    "scenario,expected_ok,expected_code",
    [
        ("success", True, ErrorCode.ok),
        ("invalid-key", False, ErrorCode.invalid_credentials),
        ("timeout", False, ErrorCode.timeout),
        ("malformed", False, ErrorCode.malformed_response),
        ("server-error", False, ErrorCode.provider_error),
    ],
)
def test_mock_adapter_scenarios_never_send_requests(
    store: ConnectionStore,
    scenario: str,
    expected_ok: bool,
    expected_code: ErrorCode,
) -> None:
    handler = Recorder(lambda request: httpx.Response(200, json=OPENAI_OK))
    service = make_service(store, handler)
    created = service.create_connection(
        write("mock", endpoint=f"mock://{scenario}", timeout_seconds=1)
    )
    assert created.uses_mock_adapter is True
    assert created.has_api_key is False
    assert created.provider_label == "Mock adapter (development only)"

    result = service.test_connection(created.id)
    assert result.ok is expected_ok
    assert result.code == expected_code
    assert result.is_mock is True
    assert "No real request was sent" in result.message or "Mock adapter" in result.message
    assert handler.requests == []
    assert service.get_connection(created.id).status.value == (
        "connected" if expected_ok else "failed"
    )


def test_mock_adapter_does_not_require_or_store_an_api_key(store: ConnectionStore) -> None:
    service = make_service(store, handler=lambda request: httpx.Response(200, json=OPENAI_OK))
    created = service.create_connection(write("mock", endpoint="mock://success", api_key="sk-x"))
    assert created.has_api_key is False
    assert b"sk-x" not in store.db_path.read_bytes()


# ----- rate limiting --------------------------------------------------------


def test_test_endpoint_rate_limit_is_enforced(store: ConnectionStore) -> None:
    service: ConnectionService = make_service(
        store,
        handler=lambda request: httpx.Response(200, json=OPENAI_OK),
        rate_limit=2,
    )
    created = service.create_connection(write("mock", endpoint="mock://success"))

    assert service.test_connection(created.id, client_key="127.0.0.1").ok is True
    assert service.test_connection(created.id, client_key="127.0.0.1").ok is True
    with pytest.raises(RateLimitExceededError) as exc_info:
        service.test_connection(created.id, client_key="127.0.0.1")
    assert exc_info.value.result is not None
    assert exc_info.value.result.code == ErrorCode.rate_limited
    assert exc_info.value.result.ok is False
    assert exc_info.value.retry_after_seconds >= 1

    # A different client address has its own window.
    assert service.test_connection(created.id, client_key="10.9.9.9").ok is True


def test_rate_limiter_window_resets(store: ConnectionStore) -> None:
    from app.connections.service import SlidingWindowRateLimiter

    now = [0.0]
    limiter = SlidingWindowRateLimiter(limit=1, window_seconds=60, clock=lambda: now[0])
    assert limiter.check("client") == 0
    assert limiter.check("client") > 0
    now[0] = 61.0
    assert limiter.check("client") == 0


def test_public_resolver_constant_is_not_used_for_private_hosts() -> None:
    # Guard: the test resolver must never return a private address for public hosts.
    assert fake_resolver("api.openai.com", 443) == [PUBLIC_IP]
