"""Connection management and connection test service.

The same normalized ``TestResult`` is returned for every provider, including
timeouts, blocked destinations, malformed responses and the development mock.
Credentials are decrypted only for the duration of an outbound request.
"""

from __future__ import annotations

import json
import logging
import threading
import time
from collections import defaultdict, deque
from collections.abc import Callable
from datetime import UTC, datetime

import httpx

from app.connections.adapters import (
    ConnectionConfig,
    MockAdapter,
    ProviderAdapter,
    ensure_valid,
    extract_output,
    get_adapter,
    preview_value,
    resolve_config,
)
from app.connections.crypto import Secrets
from app.connections.errors import (
    ConfigValidationError,
    ConnectionNotFoundError,
    MalformedResponseError,
    RateLimitExceededError,
    UnsupportedProviderError,
)
from app.connections.schemas import (
    AuthType,
    ConnectionPublic,
    ConnectionStatus,
    ConnectionWrite,
    ErrorCode,
    HeaderSummary,
    HttpMethod,
    Provider,
    TestResult,
)
from app.connections.security import (
    DestinationError,
    default_resolve,
    redact_secrets,
    validate_outbound_url,
)
from app.connections.store import ConnectionRecord, ConnectionStore, new_connection_id

logger = logging.getLogger(__name__)


def utc_now() -> datetime:
    return datetime.now(UTC)


class SlidingWindowRateLimiter:
    """In-memory sliding window limiter. Limits apply per key (client address).

    The state is per API process. A shared store (for example Redis) is needed
    when several API workers run behind a load balancer.
    """

    def __init__(
        self,
        limit: int = 10,
        window_seconds: int = 60,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.limit = max(1, limit)
        self.window_seconds = max(1, window_seconds)
        self._clock = clock
        self._events: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, key: str) -> int:
        """Record an attempt. Returns 0 when allowed, else seconds until retry."""
        now = self._clock()
        with self._lock:
            events = self._events[key]
            while events and now - events[0] >= self.window_seconds:
                events.popleft()
            if len(events) >= self.limit:
                retry_after = self.window_seconds - (now - events[0])
                return max(1, int(retry_after + 0.999))
            events.append(now)
            return 0


class ConnectionService:
    def __init__(
        self,
        store: ConnectionStore,
        *,
        resolver: Callable[[str, int], list[str]] = default_resolve,
        transport: httpx.BaseTransport | None = None,
        max_response_bytes: int = 1_000_000,
        rate_limiter: SlidingWindowRateLimiter | None = None,
    ) -> None:
        self.store = store
        self._resolver = resolver
        self._transport = transport
        self._max_response_bytes = max(1024, max_response_bytes)
        self._rate_limiter = rate_limiter or SlidingWindowRateLimiter()

    # ----- public representations ---------------------------------------

    def _to_public(self, record: ConnectionRecord, adapter: ProviderAdapter) -> ConnectionPublic:
        header_has_value: dict[str, bool] = {name: True for name in record.header_names}
        has_key = False
        try:
            secrets = record.secrets or self.store.decrypt_secrets(record.secrets_token)
            has_key = bool(secrets.api_key)
            header_has_value = {
                name: bool(secrets.header_values.get(name)) for name in record.header_names
            }
        except ValueError:
            # An old record encrypted with a different key: report no stored secrets.
            has_key = False
        last_test = TestResult.model_validate(record.last_test) if record.last_test else None
        return ConnectionPublic(
            id=record.id,
            name=record.name,
            provider=record.provider,
            provider_label=adapter.label,
            endpoint=record.endpoint,
            auth_type=AuthType(record.auth_type),
            api_key_header_name=record.api_key_header_name,
            api_key_query_param=record.api_key_query_param,
            http_method=record.http_method,
            headers=[
                HeaderSummary(name=name, has_value=header_has_value.get(name, False))
                for name in record.header_names
            ],
            body_template=record.body_template,
            response_path=record.response_path,
            timeout_seconds=record.timeout_seconds,
            has_api_key=has_key,
            uses_mock_adapter=adapter.is_mock,
            status=record.status,
            last_test=last_test,
            created_at=record.created_at,
            updated_at=record.updated_at,
        )

    def _adapter_for(self, provider: Provider) -> ProviderAdapter:
        try:
            return get_adapter(provider)
        except UnsupportedProviderError as exc:
            raise ConfigValidationError({"provider": "This provider is not supported."}) from exc

    # ----- CRUD ----------------------------------------------------------

    def list_connections(self) -> list[ConnectionPublic]:
        result: list[ConnectionPublic] = []
        for record in self.store.list_records():
            result.append(self._to_public(record, self._adapter_for(record.provider)))
        return result

    def get_connection(self, connection_id: str) -> ConnectionPublic:
        record = self.store.get_record(connection_id)
        if record is None:
            raise ConnectionNotFoundError(connection_id)
        return self._to_public(record, self._adapter_for(record.provider))

    def create_connection(self, payload: ConnectionWrite) -> ConnectionPublic:
        adapter = self._adapter_for(payload.provider)
        config, secrets = self._prepare(adapter, payload, existing=None)
        now = utc_now()
        record = ConnectionRecord(
            id=new_connection_id(),
            name=config.name,
            provider=adapter.provider,
            endpoint=config.endpoint,
            auth_type=config.auth_type,
            api_key_header_name=config.api_key_header_name,
            api_key_query_param=config.api_key_query_param,
            http_method=HttpMethod(config.http_method),
            header_names=config.header_names,
            body_template=config.body_template,
            response_path=config.response_path,
            timeout_seconds=config.timeout_seconds,
            status=ConnectionStatus.untested,
            last_test=None,
            created_at=now,
            updated_at=now,
            secrets_token=b"",
        )
        saved = self.store.insert(record, secrets)
        logger.info("connection created id=%s provider=%s", saved.id, saved.provider.value)
        return self._to_public(saved, adapter)

    def update_connection(self, connection_id: str, payload: ConnectionWrite) -> ConnectionPublic:
        existing = self.store.get_record(connection_id, with_secrets=True)
        if existing is None or existing.secrets is None:
            raise ConnectionNotFoundError(connection_id)
        adapter = self._adapter_for(payload.provider)
        config, secrets = self._prepare(adapter, payload, existing=existing)
        updated = ConnectionRecord(
            id=existing.id,
            name=config.name,
            provider=adapter.provider,
            endpoint=config.endpoint,
            auth_type=config.auth_type,
            api_key_header_name=config.api_key_header_name,
            api_key_query_param=config.api_key_query_param,
            http_method=HttpMethod(config.http_method),
            header_names=config.header_names,
            body_template=config.body_template,
            response_path=config.response_path,
            timeout_seconds=config.timeout_seconds,
            status=ConnectionStatus.untested,
            last_test=None,
            created_at=existing.created_at,
            updated_at=utc_now(),
            secrets_token=b"",
        )
        saved = self.store.update(updated, secrets)
        logger.info("connection updated id=%s provider=%s", saved.id, saved.provider.value)
        return self._to_public(saved, adapter)

    def delete_connection(self, connection_id: str) -> None:
        if not self.store.delete(connection_id):
            raise ConnectionNotFoundError(connection_id)
        logger.info("connection deleted id=%s", connection_id)

    # ----- configuration and secrets -------------------------------------

    def _prepare(
        self,
        adapter: ProviderAdapter,
        payload: ConnectionWrite,
        *,
        existing: ConnectionRecord | None,
    ) -> tuple[ConnectionConfig, Secrets]:
        raw = payload.model_dump()
        config = resolve_config(adapter, raw)

        old_secrets = existing.secrets if existing is not None else None
        old_headers_lower = (
            {name.lower(): value for name, value in old_secrets.header_values.items()}
            if old_secrets
            else {}
        )

        header_values: dict[str, str] = {}
        for item in payload.headers:
            name = item.name.strip()
            value = item.value
            if not value and name.lower() in old_headers_lower:
                value = old_headers_lower[name.lower()]
            header_values[name] = value

        uses_key = config.auth_type != AuthType.none.value and not adapter.is_mock
        if uses_key:
            api_key = payload.api_key or (old_secrets.api_key if old_secrets else None)
        else:
            api_key = None

        secrets = Secrets(api_key=api_key, header_values=header_values)
        ensure_valid(adapter, config, secrets)
        return config, secrets

    # ----- connection test ------------------------------------------------

    def test_connection(self, connection_id: str, *, client_key: str = "local") -> TestResult:
        record = self.store.get_record(connection_id, with_secrets=True)
        if record is None or record.secrets is None:
            raise ConnectionNotFoundError(connection_id)

        try:
            adapter = get_adapter(record.provider)
        except UnsupportedProviderError:
            result = self._error_result(
                ErrorCode.unsupported_provider,
                "This provider is not supported by the connection test service.",
                is_mock=False,
            )
            return self._persist_result(record.id, result)

        retry_after = self._rate_limiter.check(client_key)
        if retry_after:
            message = f"Too many connection tests. Try again in {retry_after} seconds."
            limited = TestResult(
                ok=False,
                status="error",
                code=ErrorCode.rate_limited,
                message=message,
                tested_at=utc_now(),
                is_mock=adapter.is_mock,
            )
            raise RateLimitExceededError(message, retry_after, result=limited)

        config = ConnectionConfig(
            name=record.name,
            provider=record.provider,
            endpoint=record.endpoint,
            auth_type=record.auth_type,
            api_key_header_name=record.api_key_header_name,
            api_key_query_param=record.api_key_query_param,
            http_method=record.http_method.value,
            header_names=record.header_names,
            body_template=record.body_template,
            response_path=record.response_path,
            timeout_seconds=record.timeout_seconds,
        )

        errors = adapter.validate(config, record.secrets)
        if errors:
            result = self._error_result(
                ErrorCode.invalid_config,
                "The saved configuration is not valid. " + " ".join(errors.values()),
                is_mock=adapter.is_mock,
                output_preview=None,
            )
            # Clear secrets from local variables as soon as they are no longer needed.
            record.secrets = None
            return self._persist_result(record.id, result)

        if isinstance(adapter, MockAdapter):
            result = self._run_mock(adapter, config)
        else:
            result = self._run_http_test(record, adapter, config, record.secrets)

        # Do not keep secrets in the record after the test.
        record.secrets = None
        return self._persist_result(record.id, result)

    def _run_mock(self, adapter: MockAdapter, config: ConnectionConfig) -> TestResult:
        outcome = adapter.simulate(config)
        is_ok = outcome.error_code == ErrorCode.ok
        return TestResult(
            ok=is_ok,
            status="success" if is_ok else "error",
            code=outcome.error_code,
            message=outcome.message,
            http_status=outcome.http_status,
            latency_ms=outcome.latency_ms,
            tested_at=utc_now(),
            is_mock=True,
            output_preview=outcome.output_preview if is_ok else None,
        )

    def _run_http_test(
        self,
        record: ConnectionRecord,
        adapter: ProviderAdapter,
        config: ConnectionConfig,
        secrets: Secrets,
    ) -> TestResult:
        secret_values = secrets.all_values()
        started = time.perf_counter()

        try:
            destination = validate_outbound_url(config.endpoint, self._resolver)
        except DestinationError as exc:
            return self._error_result(
                exc.code,
                exc.message,
                is_mock=False,
                latency_ms=self._elapsed_ms(started),
            )

        try:
            prepared = adapter.build_request(config, secrets)
        except (ValueError, TypeError):
            return self._error_result(
                ErrorCode.invalid_config,
                "The request could not be built from the saved configuration.",
                is_mock=False,
                latency_ms=self._elapsed_ms(started),
            )

        if destination.port != 443:
            return self._error_result(
                ErrorCode.blocked_destination,
                "Only the standard HTTPS port (443) is allowed for outbound connections.",
                is_mock=False,
            )

        timeout = httpx.Timeout(
            float(config.timeout_seconds),
            connect=min(5.0, float(config.timeout_seconds)),
        )

        try:
            with (
                httpx.Client(
                    timeout=timeout,
                    follow_redirects=False,
                    trust_env=False,
                    transport=self._transport,
                ) as client,
                client.stream(
                    prepared.method,
                    prepared.url,
                    headers=prepared.headers,
                    json=prepared.json_body,
                ) as response,
            ):
                status_code = response.status_code
                body = bytearray()
                for chunk in response.iter_bytes():
                    body.extend(chunk)
                    if len(body) > self._max_response_bytes:
                        return self._error_result(
                            ErrorCode.provider_error,
                            "The endpoint response was larger than the allowed limit.",
                            is_mock=False,
                            http_status=status_code,
                            latency_ms=self._elapsed_ms(started),
                        )
                encoding = response.encoding or "utf-8"
                try:
                    body_text = bytes(body).decode(encoding, errors="replace")
                except LookupError:
                    body_text = bytes(body).decode("utf-8", errors="replace")
        except httpx.TimeoutException:
            return self._error_result(
                ErrorCode.timeout,
                f"The connection timed out after {config.timeout_seconds} seconds. "
                "The provider did not answer in time.",
                is_mock=False,
                latency_ms=self._elapsed_ms(started),
            )
        except httpx.RequestError:
            return self._error_result(
                ErrorCode.connection_failed,
                "Could not reach the endpoint. Check the endpoint URL and the network.",
                is_mock=False,
                latency_ms=self._elapsed_ms(started),
            )
        except Exception:  # noqa: BLE001 - never surface raw exception text (may hold secrets)
            logger.exception(
                "Unexpected connection test failure id=%s provider=%s",
                record.id,
                record.provider.value,
            )
            return self._error_result(
                ErrorCode.connection_failed,
                "The connection test failed for an unexpected reason.",
                is_mock=False,
                latency_ms=self._elapsed_ms(started),
            )

        latency_ms = self._elapsed_ms(started)
        return self._evaluate_response(
            adapter=adapter,
            config=config,
            status_code=status_code,
            body_text=body_text,
            secret_values=secret_values,
            latency_ms=latency_ms,
        )

    def _evaluate_response(
        self,
        *,
        adapter: ProviderAdapter,
        config: ConnectionConfig,
        status_code: int,
        body_text: str,
        secret_values: list[str],
        latency_ms: int,
    ) -> TestResult:
        if 300 <= status_code < 400:
            return self._error_result(
                ErrorCode.redirect_blocked,
                f"The endpoint returned a redirect (HTTP {status_code}). "
                "Redirects are blocked for security.",
                is_mock=False,
                http_status=status_code,
                latency_ms=latency_ms,
            )
        if status_code in (401, 403):
            return self._error_result(
                ErrorCode.invalid_credentials,
                f"The provider rejected the credentials (HTTP {status_code}). "
                "Check the API key for this connection.",
                is_mock=False,
                http_status=status_code,
                latency_ms=latency_ms,
            )
        if status_code == 429:
            return self._error_result(
                ErrorCode.rate_limited,
                "The provider rate limited the request (HTTP 429). Try again later.",
                is_mock=False,
                http_status=status_code,
                latency_ms=latency_ms,
            )
        if status_code == 404:
            return self._error_result(
                ErrorCode.provider_error,
                "The endpoint was not found (HTTP 404). Check the endpoint URL.",
                is_mock=False,
                http_status=status_code,
                latency_ms=latency_ms,
            )
        if status_code >= 500:
            return self._error_result(
                ErrorCode.provider_error,
                f"The provider returned a server error (HTTP {status_code}). Try again later.",
                is_mock=False,
                http_status=status_code,
                latency_ms=latency_ms,
            )
        if not 200 <= status_code < 300:
            detail = self._provider_detail(body_text, secret_values)
            message = f"The provider rejected the request (HTTP {status_code})."
            if detail:
                message = f"{message} Provider message: {detail}"
            return self._error_result(
                ErrorCode.provider_error,
                message,
                is_mock=False,
                http_status=status_code,
                latency_ms=latency_ms,
            )

        try:
            preview = extract_output(body_text, config.response_path)
        except MalformedResponseError as exc:
            return self._error_result(
                ErrorCode.malformed_response,
                f"The response was not in the expected format. {exc.message}",
                is_mock=False,
                http_status=status_code,
                latency_ms=latency_ms,
            )

        return TestResult(
            ok=True,
            status="success",
            code=ErrorCode.ok,
            message=(
                f"Connection succeeded (HTTP {status_code}). "
                f"The provider answered in {latency_ms} ms."
            ),
            http_status=status_code,
            latency_ms=latency_ms,
            tested_at=utc_now(),
            is_mock=False,
            output_preview=preview_value(preview) if preview else None,
        )

    @staticmethod
    def _provider_detail(body_text: str, secret_values: list[str]) -> str | None:
        """Short, redacted error message from a provider error body."""
        candidate: str | None = None
        try:
            parsed = json.loads(body_text)
        except ValueError:
            parsed = None
        if isinstance(parsed, dict):
            error = parsed.get("error")
            if isinstance(error, dict) and isinstance(error.get("message"), str):
                candidate = error["message"]
            elif isinstance(error, str):
                candidate = error
            elif isinstance(parsed.get("message"), str):
                candidate = parsed["message"]
            elif isinstance(parsed.get("detail"), str):
                candidate = parsed["detail"]
        if not candidate:
            return None
        cleaned = redact_secrets(candidate, secret_values)
        return cleaned or None

    @staticmethod
    def _elapsed_ms(started: float) -> int:
        return max(0, int(round((time.perf_counter() - started) * 1000)))

    @staticmethod
    def _error_result(
        code: ErrorCode,
        message: str,
        *,
        is_mock: bool,
        http_status: int | None = None,
        latency_ms: int | None = None,
        output_preview: str | None = None,
    ) -> TestResult:
        return TestResult(
            ok=False,
            status="error",
            code=code,
            message=message,
            http_status=http_status,
            latency_ms=latency_ms,
            tested_at=utc_now(),
            is_mock=is_mock,
            output_preview=output_preview,
        )

    def _persist_result(self, connection_id: str, result: TestResult) -> TestResult:
        status = ConnectionStatus.connected if result.ok else ConnectionStatus.failed
        self.store.set_test_result(connection_id, status, result.model_dump(mode="json"))
        logger.info(
            "connection test id=%s ok=%s code=%s http_status=%s latency_ms=%s mock=%s",
            connection_id,
            result.ok,
            result.code.value,
            result.http_status,
            result.latency_ms,
            result.is_mock,
        )
        return result
