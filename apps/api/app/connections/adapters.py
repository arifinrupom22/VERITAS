"""Provider adapters with a common interface.

Every supported provider has its own request format and response shape. The
adapters build the test request and extract the output, so the connection test
service can return one normalized result for all providers.
"""

from __future__ import annotations

import json
import re
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any

from app.connections.crypto import Secrets
from app.connections.errors import (
    ConfigValidationError,
    MalformedResponseError,
    UnsupportedProviderError,
)
from app.connections.schemas import AuthType, ErrorCode, HttpMethod, Provider
from app.connections.security import (
    NO_BODY_METHODS,
    QUERY_PARAM_RE,
    RESPONSE_PATH_RE,
    DestinationError,
    append_query_params,
    validate_destination_shape,
    validate_header_name,
    validate_header_value,
)

USER_AGENT = "VERITAS-Connection-Test/0.3"
PREVIEW_LIMIT = 200

OPENAI_BODY_TEMPLATE = json.dumps(
    {
        "model": "gpt-4o-mini",
        "messages": [{"role": "user", "content": "ping"}],
        "max_tokens": 1,
    },
    indent=2,
)
GEMINI_BODY_TEMPLATE = json.dumps(
    {"contents": [{"parts": [{"text": "ping"}]}]},
    indent=2,
)

_PATH_SEGMENT_RE = re.compile(r"^([A-Za-z0-9_-]+)(?:\[(\d+)\])?$")


@dataclass(frozen=True)
class ConnectionConfig:
    """Public, non-secret connection configuration."""

    name: str
    provider: Provider
    endpoint: str
    auth_type: str
    api_key_header_name: str | None
    api_key_query_param: str | None
    http_method: str
    header_names: list[str]
    body_template: str
    response_path: str
    timeout_seconds: int


@dataclass(frozen=True)
class PreparedRequest:
    method: str
    url: str
    headers: dict[str, str] = field(default_factory=dict)
    json_body: Any | None = None


@dataclass(frozen=True)
class MockOutcome:
    error_code: ErrorCode
    message: str
    http_status: int | None
    output_preview: str | None = None
    latency_ms: int | None = None


def preview_value(value: Any) -> str | None:
    """Short display string for an extracted response value."""
    if value is None:
        return None
    if isinstance(value, str):
        text = value
    else:
        try:
            text = json.dumps(value, ensure_ascii=False)
        except (TypeError, ValueError):
            text = str(value)
    text = " ".join(text.split())
    if not text:
        return None
    if len(text) > PREVIEW_LIMIT:
        return text[: PREVIEW_LIMIT - 3] + "..."
    return text


def extract_path(payload: Any, path: str) -> Any:
    """Walk a dot/bracket path such as ``choices[0].message.content``."""
    current = payload
    for segment in path.split("."):
        match = _PATH_SEGMENT_RE.fullmatch(segment)
        if not match:
            raise KeyError(path)
        key, index = match.group(1), match.group(2)
        if key:
            if not isinstance(current, dict) or key not in current:
                raise KeyError(path)
            current = current[key]
        if index is not None:
            position = int(index)
            if not isinstance(current, list) or position >= len(current):
                raise KeyError(path)
            current = current[position]
    return current


def extract_output(body_text: str, response_path: str) -> str | None:
    """Extract the configured field from a successful response body.

    When ``response_path`` is empty, any JSON or plain-text body is accepted
    (used by the custom REST adapter).
    """
    stripped = body_text.strip()
    if not stripped:
        if response_path:
            raise MalformedResponseError(
                "The endpoint returned an empty response, so the configured field is missing."
            )
        return None

    try:
        payload = json.loads(stripped)
    except ValueError as exc:
        if response_path:
            raise MalformedResponseError(
                "The endpoint returned a response that is not valid JSON."
            ) from exc
        return preview_value(stripped)

    if not response_path:
        return preview_value(payload)

    try:
        value = extract_path(payload, response_path)
    except KeyError as exc:
        raise MalformedResponseError(
            f'The response did not contain the configured field "{response_path}".'
        ) from exc

    preview = preview_value(value)
    if preview is None:
        raise MalformedResponseError(
            f'The configured field "{response_path}" is empty in the response.'
        )
    return preview


class ProviderAdapter(ABC):
    """Common interface for all provider adapters."""

    provider: Provider
    label: str
    is_mock: bool = False
    auth_types: tuple[str, ...] = (AuthType.none.value,)
    default_auth_type: str = AuthType.none.value
    methods: tuple[str, ...] = (HttpMethod.GET.value,)
    default_method: str = HttpMethod.GET.value
    default_endpoint: str = ""
    default_body_template: str = ""
    default_response_path: str = ""
    default_api_key_header_name: str | None = None
    default_api_key_query_param: str | None = None
    body_required: bool = False

    # ----- configuration -------------------------------------------------

    def validate(self, config: ConnectionConfig, secrets: Secrets) -> dict[str, str]:
        """Return field -> message errors. An empty dict means valid."""
        errors: dict[str, str] = {}

        if config.auth_type not in self.auth_types:
            errors["auth_type"] = (
                f"{self.label} does not support this authentication type. "
                f"Choose one of: {', '.join(self.auth_types)}."
            )
        if config.http_method not in self.methods:
            errors["http_method"] = f"{self.label} only supports: {', '.join(self.methods)}."

        if config.endpoint and not self.is_mock:
            try:
                validate_destination_shape(config.endpoint)
            except DestinationError as exc:
                errors["endpoint"] = exc.message

        self._validate_auth_fields(config, secrets, errors)
        self._validate_headers(config, secrets, errors)
        self._validate_body(config, errors)
        self._validate_response_path(config, errors)
        return errors

    def _validate_auth_fields(
        self, config: ConnectionConfig, secrets: Secrets, errors: dict[str, str]
    ) -> None:
        needs_key = config.auth_type != AuthType.none.value
        if needs_key and not secrets.api_key and "api_key" not in errors:
            errors["api_key"] = "Enter an API key for this authentication type."
        if config.auth_type == AuthType.api_key_header.value:
            name = config.api_key_header_name or ""
            name_error = validate_header_name(name)
            if name_error:
                errors["api_key_header_name"] = (
                    "Enter the header name for the API key (for example x-api-key)."
                )
            else:
                conflict = self._auth_header_conflict(config, name)
                if conflict:
                    errors["headers"] = conflict
        if config.auth_type == AuthType.query_param.value:
            param = config.api_key_query_param or ""
            if not QUERY_PARAM_RE.fullmatch(param):
                errors["api_key_query_param"] = (
                    "Enter a valid query parameter name (letters, digits, _ or -)."
                )

    def _validate_headers(
        self, config: ConnectionConfig, secrets: Secrets, errors: dict[str, str]
    ) -> None:
        seen: set[str] = set()
        for name in config.header_names:
            lowered = name.lower()
            name_error = validate_header_name(name)
            if name_error:
                errors["headers"] = name_error
                return
            if lowered in seen:
                errors["headers"] = f'The header "{name}" is listed more than once.'
                return
            seen.add(lowered)
            value = secrets.header_values.get(name, "")
            if not value:
                errors["headers"] = f'Enter a value for the header "{name}".'
                return
            value_error = validate_header_value(name, value)
            if value_error:
                errors["headers"] = value_error
                return

        conflict = self._auth_header_conflict(config, None)
        if conflict and "headers" not in errors:
            errors["headers"] = conflict

    def _auth_header_conflict(
        self, config: ConnectionConfig, header_name: str | None
    ) -> str | None:
        """Custom headers must not duplicate the header generated by the auth type."""
        auth_header: str | None = None
        if config.auth_type == AuthType.bearer.value:
            auth_header = "authorization"
        elif config.auth_type == AuthType.api_key_header.value:
            candidate = header_name or config.api_key_header_name or ""
            auth_header = candidate.lower() or None
        if not auth_header:
            return None
        for name in config.header_names:
            if name.lower() == auth_header:
                return (
                    f'The "{name}" header is set by the authentication type. '
                    "Remove it from custom headers."
                )
        return None

    def _validate_body(self, config: ConnectionConfig, errors: dict[str, str]) -> None:
        template = config.body_template.strip()
        if config.http_method in NO_BODY_METHODS:
            if template:
                errors["body_template"] = (
                    f"A {config.http_method} request cannot have a request body. "
                    "Leave the body template empty."
                )
            return
        if not template:
            if self.body_required:
                errors["body_template"] = "Enter a JSON request body template."
            return
        try:
            parsed = json.loads(template)
        except ValueError:
            errors["body_template"] = "The request body template must be valid JSON."
            return
        if not isinstance(parsed, dict):
            errors["body_template"] = "The request body template must be a JSON object."

    def _validate_response_path(self, config: ConnectionConfig, errors: dict[str, str]) -> None:
        if not config.response_path:
            if self.default_response_path:
                errors["response_path"] = "Enter the field path to extract from the response."
            return
        if not RESPONSE_PATH_RE.fullmatch(config.response_path):
            errors["response_path"] = (
                "Use a field path such as choices[0].message.content "
                "(letters, digits, dots, brackets and indexes only)."
            )

    # ----- request building ----------------------------------------------

    def _auth_parts(
        self, config: ConnectionConfig, secrets: Secrets
    ) -> tuple[dict[str, str], dict[str, str]]:
        headers: dict[str, str] = {}
        params: dict[str, str] = {}
        if not secrets.api_key:
            return headers, params
        if config.auth_type == AuthType.bearer.value:
            headers["Authorization"] = f"Bearer {secrets.api_key}"
        elif config.auth_type == AuthType.api_key_header.value and config.api_key_header_name:
            headers[config.api_key_header_name] = secrets.api_key
        elif config.auth_type == AuthType.query_param.value and config.api_key_query_param:
            params[config.api_key_query_param] = secrets.api_key
        return headers, params

    def build_request(self, config: ConnectionConfig, secrets: Secrets) -> PreparedRequest:
        headers: dict[str, str] = {"Accept": "application/json", "User-Agent": USER_AGENT}
        for name in config.header_names:
            headers[name] = secrets.header_values.get(name, "")

        auth_headers, params = self._auth_parts(config, secrets)
        headers.update(auth_headers)

        json_body: Any | None = None
        if config.http_method not in NO_BODY_METHODS and config.body_template.strip():
            json_body = json.loads(config.body_template)

        return PreparedRequest(
            method=config.http_method,
            url=append_query_params(config.endpoint, params),
            headers=headers,
            json_body=json_body,
        )

    @abstractmethod
    def create_config(self, config: ConnectionConfig) -> ConnectionConfig:
        """Return the config with adapter-specific defaults already resolved."""


class _JsonApiAdapter(ProviderAdapter):
    """Shared behaviour for JSON API providers with response path extraction."""

    def create_config(self, config: ConnectionConfig) -> ConnectionConfig:
        return config


class OpenAIAdapter(_JsonApiAdapter):
    provider = Provider.openai
    label = "OpenAI API"
    auth_types = (AuthType.bearer.value, AuthType.api_key_header.value)
    default_auth_type = AuthType.bearer.value
    methods = (HttpMethod.POST.value,)
    default_method = HttpMethod.POST.value
    default_endpoint = "https://api.openai.com/v1/chat/completions"
    default_body_template = OPENAI_BODY_TEMPLATE
    default_response_path = "choices[0].message.content"
    default_api_key_header_name = "api-key"
    body_required = True


class GeminiAdapter(_JsonApiAdapter):
    provider = Provider.gemini
    label = "Gemini API"
    auth_types = (AuthType.api_key_header.value, AuthType.query_param.value)
    default_auth_type = AuthType.api_key_header.value
    methods = (HttpMethod.POST.value,)
    default_method = HttpMethod.POST.value
    default_endpoint = (
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
    )
    default_body_template = GEMINI_BODY_TEMPLATE
    default_response_path = "candidates[0].content.parts[0].text"
    default_api_key_header_name = "x-goog-api-key"
    default_api_key_query_param = "key"
    body_required = True


class OpenAICompatibleAdapter(_JsonApiAdapter):
    provider = Provider.openai_compatible
    label = "OpenAI-compatible API"
    auth_types = (AuthType.bearer.value, AuthType.api_key_header.value, AuthType.none.value)
    default_auth_type = AuthType.bearer.value
    methods = (HttpMethod.POST.value,)
    default_method = HttpMethod.POST.value
    default_endpoint = ""
    default_body_template = OPENAI_BODY_TEMPLATE
    default_response_path = "choices[0].message.content"
    default_api_key_header_name = "api-key"
    body_required = True

    def validate(self, config: ConnectionConfig, secrets: Secrets) -> dict[str, str]:
        errors = super().validate(config, secrets)
        if not config.endpoint:
            errors["endpoint"] = "Enter the API endpoint URL for this provider."
        return errors


class CustomRestAdapter(_JsonApiAdapter):
    provider = Provider.custom_rest
    label = "Custom REST API"
    auth_types = (
        AuthType.bearer.value,
        AuthType.api_key_header.value,
        AuthType.query_param.value,
        AuthType.none.value,
    )
    default_auth_type = AuthType.bearer.value
    methods = (
        HttpMethod.GET.value,
        HttpMethod.POST.value,
        HttpMethod.PUT.value,
        HttpMethod.PATCH.value,
        HttpMethod.DELETE.value,
    )
    default_method = HttpMethod.GET.value
    default_endpoint = ""
    default_body_template = ""
    default_response_path = ""
    default_api_key_header_name = "X-API-Key"
    default_api_key_query_param = "api_key"

    def validate(self, config: ConnectionConfig, secrets: Secrets) -> dict[str, str]:
        errors = super().validate(config, secrets)
        if not config.endpoint:
            errors["endpoint"] = "Enter the API endpoint URL for this provider."
        return errors


MOCK_SCENARIOS: dict[str, MockOutcome] = {
    "success": MockOutcome(
        error_code=ErrorCode.ok,
        message="Mock adapter: simulated a successful connection. No real request was sent.",
        http_status=200,
        output_preview="mock: ok",
        latency_ms=12,
    ),
    "invalid-key": MockOutcome(
        error_code=ErrorCode.invalid_credentials,
        message="Mock adapter: simulated invalid credentials (HTTP 401). Check the API key.",
        http_status=401,
    ),
    "timeout": MockOutcome(
        error_code=ErrorCode.timeout,
        message="Mock adapter: simulated a timeout. The provider did not answer in time.",
        http_status=None,
    ),
    "malformed": MockOutcome(
        error_code=ErrorCode.malformed_response,
        message="Mock adapter: simulated a malformed response. The configured field was missing.",
        http_status=200,
    ),
    "server-error": MockOutcome(
        error_code=ErrorCode.provider_error,
        message="Mock adapter: simulated a provider server error (HTTP 500).",
        http_status=500,
    ),
}
MOCK_SCENARIO_LIST = ", ".join(f"mock://{name}" for name in MOCK_SCENARIOS)


class MockAdapter(ProviderAdapter):
    """DEVELOPMENT ONLY. Simulates every test outcome without any network request."""

    provider = Provider.mock
    label = "Mock adapter (development only)"
    is_mock = True
    auth_types = (AuthType.none.value,)
    default_auth_type = AuthType.none.value
    methods = (HttpMethod.GET.value,)
    default_method = HttpMethod.GET.value
    default_endpoint = "mock://success"
    default_body_template = ""
    default_response_path = ""
    default_api_key_header_name = None
    default_api_key_query_param = None

    def validate(self, config: ConnectionConfig, secrets: Secrets) -> dict[str, str]:
        errors: dict[str, str] = {}
        if config.auth_type != AuthType.none.value:
            errors["auth_type"] = "The mock adapter does not use authentication."
        if config.http_method != HttpMethod.GET.value:
            errors["http_method"] = "The mock adapter only supports GET."
        scenario = config.endpoint.removeprefix("mock://")
        if (
            not config.endpoint.startswith("mock://")
            or scenario not in MOCK_SCENARIOS
            or "/" in scenario
        ):
            errors["endpoint"] = f"Choose a mock scenario: {MOCK_SCENARIO_LIST}."
        if config.body_template.strip():
            errors["body_template"] = "The mock adapter does not send a request body."
        if config.response_path:
            errors["response_path"] = "The mock adapter does not extract a response field."
        return errors

    def build_request(self, config: ConnectionConfig, secrets: Secrets) -> PreparedRequest:
        raise RuntimeError("The mock adapter never builds a real network request.")

    def create_config(self, config: ConnectionConfig) -> ConnectionConfig:
        return config

    def simulate(self, config: ConnectionConfig) -> MockOutcome:
        scenario = config.endpoint.removeprefix("mock://")
        return MOCK_SCENARIOS.get(scenario, MOCK_SCENARIOS["malformed"])


_ADAPTERS: dict[Provider, ProviderAdapter] = {
    adapter.provider: adapter
    for adapter in (
        OpenAIAdapter(),
        GeminiAdapter(),
        OpenAICompatibleAdapter(),
        CustomRestAdapter(),
        MockAdapter(),
    )
}


def get_adapter(provider: Provider | str) -> ProviderAdapter:
    """Look up an adapter. Raises UnsupportedProviderError for unknown providers."""
    try:
        key = provider if isinstance(provider, Provider) else Provider(str(provider))
    except ValueError as exc:
        raise UnsupportedProviderError(str(provider)) from exc
    adapter = _ADAPTERS.get(key)
    if adapter is None:
        raise UnsupportedProviderError(str(provider))
    return adapter


def list_adapters() -> list[ProviderAdapter]:
    return list(_ADAPTERS.values())


def resolve_config(adapter: ProviderAdapter, raw: dict[str, Any]) -> ConnectionConfig:
    """Apply provider defaults to a raw create/update payload."""
    auth_type = raw.get("auth_type") or adapter.default_auth_type
    method = raw.get("http_method") or adapter.default_method
    endpoint = (raw.get("endpoint") or "").strip() or adapter.default_endpoint
    body_template = raw.get("body_template")
    response_path = raw.get("response_path")
    header_name = raw.get("api_key_header_name") or (
        adapter.default_api_key_header_name if auth_type == AuthType.api_key_header.value else None
    )
    query_param = raw.get("api_key_query_param") or (
        adapter.default_api_key_query_param if auth_type == AuthType.query_param.value else None
    )
    headers = raw.get("headers") or []
    return adapter.create_config(
        ConnectionConfig(
            name=str(raw.get("name") or "").strip(),
            provider=adapter.provider,
            endpoint=endpoint,
            auth_type=str(auth_type),
            api_key_header_name=header_name,
            api_key_query_param=query_param,
            http_method=str(method),
            header_names=[str(item["name"]).strip() for item in headers],
            body_template=(
                adapter.default_body_template if body_template is None else str(body_template)
            ),
            response_path=(
                adapter.default_response_path if response_path is None else str(response_path)
            ),
            timeout_seconds=int(raw.get("timeout_seconds") or 10),
        )
    )


def ensure_valid(adapter: ProviderAdapter, config: ConnectionConfig, secrets: Secrets) -> None:
    errors = adapter.validate(config, secrets)
    if errors:
        raise ConfigValidationError(errors)
