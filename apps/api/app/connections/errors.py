"""Domain errors for connection management."""

from __future__ import annotations

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.connections.schemas import TestResult


class ConfigValidationError(Exception):
    """The connection configuration is not valid. Keys match request field names."""

    def __init__(self, field_errors: dict[str, str]) -> None:
        super().__init__("The connection configuration is not valid.")
        self.field_errors = field_errors


class UnsupportedProviderError(Exception):
    """The provider has no registered adapter."""

    def __init__(self, provider: str) -> None:
        super().__init__(f"Unsupported provider: {provider}")
        self.provider = provider


class ConnectionNotFoundError(Exception):
    """The connection does not exist in the server store."""

    def __init__(self, connection_id: str) -> None:
        super().__init__("This connection no longer exists.")
        self.connection_id = connection_id


class RateLimitExceededError(Exception):
    """Too many connection tests were requested in the current window."""

    def __init__(
        self,
        message: str,
        retry_after_seconds: int,
        result: TestResult | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.retry_after_seconds = retry_after_seconds
        self.result = result


class MalformedResponseError(Exception):
    """The provider answered, but the body did not match the expected shape."""

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message
