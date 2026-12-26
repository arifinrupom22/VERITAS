"""Pydantic schemas for the connection API and the normalized test result."""

from __future__ import annotations

from datetime import datetime
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class Provider(StrEnum):
    openai = "openai"
    gemini = "gemini"
    openai_compatible = "openai_compatible"
    custom_rest = "custom_rest"
    mock = "mock"


class AuthType(StrEnum):
    bearer = "bearer"
    api_key_header = "api_key_header"
    query_param = "query_param"
    none = "none"


class HttpMethod(StrEnum):
    GET = "GET"
    POST = "POST"
    PUT = "PUT"
    PATCH = "PATCH"
    DELETE = "DELETE"


class ConnectionStatus(StrEnum):
    untested = "untested"
    connected = "connected"
    failed = "failed"


class ErrorCode(StrEnum):
    ok = "ok"
    invalid_credentials = "invalid_credentials"
    timeout = "timeout"
    blocked_destination = "blocked_destination"
    redirect_blocked = "redirect_blocked"
    connection_failed = "connection_failed"
    rate_limited = "rate_limited"
    malformed_response = "malformed_response"
    provider_error = "provider_error"
    invalid_config = "invalid_config"
    unsupported_provider = "unsupported_provider"


class HeaderInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    name: str = Field(min_length=1, max_length=64)
    # Values are secret: they are encrypted at rest and never returned by the API.
    value: str = Field(default="", max_length=2048)


class HeaderSummary(BaseModel):
    """Public header information. The value is never included."""

    name: str
    has_value: bool


class ConnectionWrite(BaseModel):
    """Create and update payload. Omitted optional fields use the provider defaults."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    name: str = Field(min_length=2, max_length=80)
    provider: Provider
    endpoint: str = Field(default="", max_length=2048)
    # Blank or omitted on update keeps the stored key.
    api_key: str | None = Field(default=None, max_length=4096)
    auth_type: AuthType | None = None
    api_key_header_name: str | None = Field(default=None, max_length=64)
    api_key_query_param: str | None = Field(default=None, max_length=64)
    http_method: HttpMethod | None = None
    headers: list[HeaderInput] = Field(default_factory=list, max_length=20)
    body_template: str | None = Field(default=None, max_length=20000)
    response_path: str | None = Field(default=None, max_length=200)
    timeout_seconds: int | None = Field(default=None, ge=1, le=30)

    @field_validator("api_key")
    @classmethod
    def normalize_api_key(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class TestResult(BaseModel):
    """Normalized result of a connection test. Never contains secrets."""

    ok: bool
    status: Literal["success", "error"]
    code: ErrorCode
    message: str
    http_status: int | None = None
    latency_ms: int | None = None
    tested_at: datetime
    is_mock: bool = False
    output_preview: str | None = None


class ConnectionPublic(BaseModel):
    """Connection metadata returned to the browser. Never includes secrets."""

    id: str
    name: str
    provider: Provider
    provider_label: str
    endpoint: str
    auth_type: AuthType
    api_key_header_name: str | None
    api_key_query_param: str | None
    http_method: HttpMethod
    headers: list[HeaderSummary]
    body_template: str
    response_path: str
    timeout_seconds: int
    has_api_key: bool
    uses_mock_adapter: bool
    status: ConnectionStatus
    last_test: TestResult | None
    created_at: datetime
    updated_at: datetime
