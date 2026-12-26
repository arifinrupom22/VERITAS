"""Provider adapter tests: different request formats, extraction and validation."""

from __future__ import annotations

import json
from dataclasses import replace
from urllib.parse import parse_qs, urlsplit

import pytest

from app.connections.adapters import (
    MockAdapter,
    extract_output,
    extract_path,
    get_adapter,
    list_adapters,
    resolve_config,
)
from app.connections.crypto import Secrets
from app.connections.errors import ConfigValidationError, MalformedResponseError
from app.connections.schemas import ErrorCode, HttpMethod, Provider
from app.connections.security import DestinationError


def config_for(provider: str, **overrides):
    adapter = get_adapter(provider)
    raw = {"name": "Test connection", "provider": provider, **overrides}
    return adapter, resolve_config(adapter, raw)


def test_registry_contains_supported_providers_and_mock_is_labeled() -> None:
    providers = {adapter.provider for adapter in list_adapters()}
    assert providers == {
        Provider.openai,
        Provider.gemini,
        Provider.openai_compatible,
        Provider.custom_rest,
        Provider.mock,
    }
    mock = get_adapter(Provider.mock)
    assert isinstance(mock, MockAdapter)
    assert mock.is_mock is True
    assert "Mock" in mock.label and "development only" in mock.label
    for provider in (Provider.openai, Provider.gemini, Provider.openai_compatible):
        assert get_adapter(provider).is_mock is False


def test_unsupported_provider_is_rejected() -> None:
    with pytest.raises(Exception) as exc_info:
        get_adapter("anthropic")
    assert "Unsupported provider" in str(exc_info.value)


def test_openai_request_format() -> None:
    adapter, config = config_for("openai", api_key="sk-openai")
    assert adapter.validate(config, Secrets(api_key="sk-openai")) == {}
    request = adapter.build_request(config, Secrets(api_key="sk-openai"))
    assert request.method == "POST"
    assert request.url == "https://api.openai.com/v1/chat/completions"
    assert request.headers["Authorization"] == "Bearer sk-openai"
    assert request.json_body["model"] == "gpt-4o-mini"
    assert request.json_body["messages"][0]["content"] == "ping"
    assert config.response_path == "choices[0].message.content"


def test_gemini_uses_a_different_request_format() -> None:
    adapter, config = config_for("gemini", api_key="gem-key")
    assert adapter.validate(config, Secrets(api_key="gem-key")) == {}
    request = adapter.build_request(config, Secrets(api_key="gem-key"))
    assert request.method == "POST"
    assert request.url.startswith("https://generativelanguage.googleapis.com/")
    assert request.headers["x-goog-api-key"] == "gem-key"
    assert "Authorization" not in request.headers
    assert "contents" in request.json_body
    assert "gem-key" not in request.url
    assert config.response_path == "candidates[0].content.parts[0].text"


def test_gemini_query_param_auth_puts_key_in_url() -> None:
    adapter, config = config_for("gemini", api_key="gem-key", auth_type="query_param")
    request = adapter.build_request(config, Secrets(api_key="gem-key"))
    query = parse_qs(urlsplit(request.url).query)
    assert query["key"] == ["gem-key"]
    assert "x-goog-api-key" not in request.headers


def test_openai_compatible_requires_an_endpoint() -> None:
    adapter, config = config_for("openai_compatible", api_key="sk-x")
    errors = adapter.validate(config, Secrets(api_key="sk-x"))
    assert "endpoint" in errors

    adapter, config = config_for(
        "openai_compatible",
        api_key="sk-x",
        endpoint="https://api.example.test/v1/chat/completions",
        auth_type="none",
    )
    errors = adapter.validate(config, Secrets(api_key=None))
    assert errors == {}


def test_custom_rest_get_request_with_headers_and_query_auth() -> None:
    adapter, config = config_for(
        "custom_rest",
        endpoint="https://custom.example.test/v1/check?version=2",
        auth_type="query_param",
        api_key="rest-key",
        headers=[{"name": "X-Team", "value": "alpha"}],
    )
    secrets = Secrets(api_key="rest-key", header_values={"X-Team": "alpha"})
    assert adapter.validate(config, secrets) == {}
    request = adapter.build_request(config, secrets)
    assert request.method == "GET"
    assert request.json_body is None
    assert request.headers["X-Team"] == "alpha"
    query = parse_qs(urlsplit(request.url).query)
    assert query["version"] == ["2"]
    assert query["api_key"] == ["rest-key"]


def test_custom_rest_post_sends_json_body() -> None:
    adapter, config = config_for(
        "custom_rest",
        endpoint="https://custom.example.test/v1/ask",
        http_method="POST",
        auth_type="none",
        body_template='{"prompt": "ping"}',
    )
    request = adapter.build_request(config, Secrets())
    assert request.method == "POST"
    assert request.json_body == {"prompt": "ping"}


def test_extract_path_handles_objects_and_lists() -> None:
    payload = {"choices": [{"message": {"content": "hello"}}]}
    assert extract_path(payload, "choices[0].message.content") == "hello"
    assert extract_output(json.dumps(payload), "choices[0].message.content") == "hello"


@pytest.mark.parametrize(
    "provider,payload,path",
    [
        ("gemini", {"candidates": [{"content": {"parts": [{"text": "gemini says hi"}]}}]}, None),
        ("custom_rest", {"data": {"items": [{"answer": 42}]}}, "data.items[0].answer"),
    ],
)
def test_extract_output_variants(provider: str, payload: dict, path: str | None) -> None:
    adapter, config = config_for(provider)
    expected_path = path or config.response_path
    assert extract_output(json.dumps(payload), expected_path) == (
        "gemini says hi" if provider == "gemini" else "42"
    )


def test_extract_output_errors() -> None:
    with pytest.raises(MalformedResponseError, match="not valid JSON"):
        extract_output("not json", "choices[0].message.content")
    with pytest.raises(MalformedResponseError, match="did not contain"):
        extract_output('{"choices": []}', "choices[0].message.content")
    with pytest.raises(MalformedResponseError, match="empty"):
        extract_output('{"answer": ""}', "answer")
    with pytest.raises(MalformedResponseError, match="empty response"):
        extract_output("", "answer")


def test_custom_rest_empty_response_path_accepts_plain_text() -> None:
    _, config = config_for("custom_rest")
    assert extract_output("plain text answer", config.response_path) == "plain text answer"
    assert extract_output("", config.response_path) is None
    assert extract_output('{"ok": true}', config.response_path) == '{"ok": true}'


def test_validation_rejects_missing_api_key() -> None:
    adapter, config = config_for("openai")
    errors = adapter.validate(config, Secrets(api_key=None))
    assert "api_key" in errors


def test_validation_rejects_unsupported_auth_and_method() -> None:
    adapter, config = config_for("openai", api_key="sk-x", auth_type="query_param")
    errors = adapter.validate(config, Secrets(api_key="sk-x"))
    assert "auth_type" in errors

    adapter, config = config_for("openai", api_key="sk-x", http_method="GET")
    errors = adapter.validate(config, Secrets(api_key="sk-x"))
    assert "http_method" in errors


def test_validation_rejects_bad_body_template() -> None:
    adapter, config = config_for("openai", api_key="sk-x", body_template="{not json")
    assert "body_template" in adapter.validate(config, Secrets(api_key="sk-x"))

    adapter, config = config_for("openai", api_key="sk-x", body_template="[1, 2]")
    assert "body_template" in adapter.validate(config, Secrets(api_key="sk-x"))

    adapter, config = config_for(
        "custom_rest",
        endpoint="https://custom.example.test/api",
        http_method="GET",
        body_template='{"a": 1}',
    )
    assert "body_template" in adapter.validate(config, Secrets(api_key="sk-x"))


def test_validation_rejects_bad_response_path() -> None:
    adapter, config = config_for("custom_rest", response_path="choices[bad].text")
    assert "response_path" in adapter.validate(config, Secrets(api_key="sk-x"))
    adapter, config = config_for("openai", api_key="sk-x", response_path="")
    assert "response_path" in adapter.validate(config, Secrets(api_key="sk-x"))


def test_validation_rejects_private_endpoint_and_plain_http() -> None:
    for endpoint in ("https://127.0.0.1/api", "https://10.0.0.8/api", "http://api.example.test"):
        adapter, config = config_for("custom_rest", endpoint=endpoint)
        errors = adapter.validate(config, Secrets(api_key="sk-x"))
        assert "endpoint" in errors


def test_validation_rejects_auth_header_conflict_and_forbidden_headers() -> None:
    adapter, config = config_for(
        "openai",
        api_key="sk-x",
        headers=[{"name": "Authorization", "value": "Bearer other"}],
    )
    secrets = Secrets(api_key="sk-x", header_values={"Authorization": "Bearer other"})
    assert "headers" in adapter.validate(config, secrets)

    adapter, config = config_for(
        "custom_rest",
        endpoint="https://custom.example.test/api",
        auth_type="none",
        headers=[{"name": "Host", "value": "internal.test"}],
    )
    secrets = Secrets(header_values={"Host": "internal.test"})
    assert "headers" in adapter.validate(config, secrets)


def test_validation_rejects_bad_header_value_and_duplicates() -> None:
    adapter, config = config_for(
        "custom_rest",
        endpoint="https://custom.example.test/api",
        auth_type="none",
        headers=[{"name": "X-Team", "value": "line1\r\nline2"}],
    )
    secrets = Secrets(header_values={"X-Team": "line1\r\nline2"})
    assert "headers" in adapter.validate(config, secrets)

    adapter, config = config_for(
        "custom_rest",
        endpoint="https://custom.example.test/api",
        auth_type="none",
        headers=[{"name": "X-Team", "value": "a"}, {"name": "x-team", "value": "b"}],
    )
    secrets = Secrets(header_values={"X-Team": "a"})
    assert "headers" in adapter.validate(config, secrets)


def test_validation_rejects_blank_header_value() -> None:
    adapter, config = config_for(
        "custom_rest",
        endpoint="https://custom.example.test/api",
        auth_type="none",
        headers=[{"name": "X-Team", "value": ""}],
    )
    errors = adapter.validate(config, Secrets(header_values={"X-Team": ""}))
    assert "headers" in errors


def test_mock_adapter_only_accepts_known_scenarios() -> None:
    adapter, config = config_for("mock")
    assert adapter.validate(config, Secrets()) == {}

    adapter, config = config_for("mock", endpoint="mock://anything")
    assert "endpoint" in adapter.validate(config, Secrets())

    adapter, config = config_for("mock", api_key="sk-should-not-be-used")
    config = replace(config, auth_type="bearer")
    assert "auth_type" in adapter.validate(config, Secrets(api_key="sk-should-not-be-used"))


def test_config_validation_error_carries_field_keys() -> None:
    from app.connections.adapters import ensure_valid

    adapter, config = config_for("openai")
    with pytest.raises(ConfigValidationError) as exc_info:
        ensure_valid(adapter, config, Secrets())
    assert "api_key" in exc_info.value.field_errors


def test_destination_shape_helper_rejects_insecure_urls() -> None:
    from app.connections.security import validate_destination_shape

    with pytest.raises(DestinationError) as exc_info:
        validate_destination_shape("http://example.test")
    assert exc_info.value.code == ErrorCode.blocked_destination


def test_http_method_enum_values_match_adapters() -> None:
    assert HttpMethod.POST.value in get_adapter("openai").methods
