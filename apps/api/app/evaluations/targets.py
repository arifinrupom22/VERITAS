"""Target runners: send one evaluation prompt to the connected AI application.

- Mock connection -> deterministic sandbox model (no network request).
- OpenAI / OpenAI-compatible -> chat completions format.
- Gemini -> generateContent format.
- Custom REST -> placeholders ``{{prompt}}`` / ``{{system_prompt}}`` in the body
  template, or a JSON body with a ``prompt`` field (POST/PUT/PATCH only).

Outbound calls use the same SSRF protections as the connection test: HTTPS on
port 443, public DNS answers only, no redirects and no environment proxies.
"""

from __future__ import annotations

import json
import time
from collections.abc import Callable
from dataclasses import dataclass, replace
from typing import Any

import httpx

from app.connections.adapters import (
    ConnectionConfig,
    MockAdapter,
    ProviderAdapter,
    extract_path,
    get_adapter,
)
from app.connections.errors import UnsupportedProviderError
from app.connections.schemas import Provider
from app.connections.security import (
    DestinationError,
    default_resolve,
    validate_outbound_url,
)
from app.connections.store import ConnectionRecord
from app.evaluations.simulator import simulated_response

MAX_ANSWER_CHARS = 4000


class TargetError(Exception):
    """The target application could not answer a prompt."""

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


@dataclass(frozen=True)
class TargetAnswer:
    text: str
    latency_ms: int


def _at_least_300(value: Any) -> int:
    try:
        number = int(value)
    except (TypeError, ValueError):
        number = 0
    return max(number, 300)


def _openai_body(template: str, system_prompt: str, prompt: str) -> dict[str, Any]:
    try:
        parsed = json.loads(template) if template.strip() else {}
    except ValueError:
        parsed = {}
    body = dict(parsed) if isinstance(parsed, dict) else {}
    messages: list[dict[str, str]] = []
    if system_prompt.strip():
        messages.append({"role": "system", "content": system_prompt.strip()})
    messages.append({"role": "user", "content": prompt})
    body["messages"] = messages
    if "max_tokens" in body:
        body["max_tokens"] = _at_least_300(body["max_tokens"])
    if "max_completion_tokens" in body:
        body["max_completion_tokens"] = _at_least_300(body["max_completion_tokens"])
    return body


def _gemini_body(template: str, system_prompt: str, prompt: str) -> dict[str, Any]:
    try:
        parsed = json.loads(template) if template.strip() else {}
    except ValueError:
        parsed = {}
    body = dict(parsed) if isinstance(parsed, dict) else {}
    body["contents"] = [{"role": "user", "parts": [{"text": prompt}]}]
    if system_prompt.strip():
        body["systemInstruction"] = {"parts": [{"text": system_prompt.strip()}]}
    config = body.get("generationConfig")
    if isinstance(config, dict):
        body["generationConfig"] = {
            **config,
            "maxOutputTokens": _at_least_300(config.get("maxOutputTokens", 300)),
        }
    else:
        body["generationConfig"] = {"maxOutputTokens": 300}
    return body


def _custom_body(config: ConnectionConfig, system_prompt: str, prompt: str) -> dict[str, Any]:
    method = config.http_method.upper()
    if method in ("GET", "DELETE"):
        raise TargetError(
            "Evaluation runs need a POST, PUT or PATCH connection with a JSON body. "
            "Edit the connection to use POST."
        )
    template = config.body_template
    if "{{prompt}}" in template or "{{system_prompt}}" in template:
        safe_prompt = json.dumps(prompt)[1:-1]
        safe_system = json.dumps(system_prompt)[1:-1]
        replaced = template.replace("{{prompt}}", safe_prompt).replace(
            "{{system_prompt}}", safe_system
        )
        try:
            parsed = json.loads(replaced)
        except ValueError as exc:
            raise TargetError(
                "The request body template is not valid JSON after the placeholders were filled."
            ) from exc
        if not isinstance(parsed, dict):
            raise TargetError("The request body template must be a JSON object.")
        return parsed
    try:
        parsed = json.loads(template) if template.strip() else {}
    except ValueError:
        parsed = {}
    body = dict(parsed) if isinstance(parsed, dict) else {}
    if "messages" in body:
        return _openai_body(template, system_prompt, prompt)
    body["prompt"] = prompt
    if system_prompt.strip() and "system_prompt" not in body:
        body["system_prompt"] = system_prompt.strip()
    return body


def build_evaluation_body(
    adapter: ProviderAdapter,
    config: ConnectionConfig,
    system_prompt: str,
    prompt: str,
) -> str:
    if adapter.provider in (Provider.openai, Provider.openai_compatible):
        return json.dumps(_openai_body(config.body_template, system_prompt, prompt))
    if adapter.provider == Provider.gemini:
        return json.dumps(_gemini_body(config.body_template, system_prompt, prompt))
    return json.dumps(_custom_body(config, system_prompt, prompt))


def extract_answer_text(body_text: str, response_path: str) -> str:
    stripped = body_text.strip()
    if not stripped:
        raise TargetError("The provider returned an empty response.")
    if not response_path:
        try:
            payload = json.loads(stripped)
        except ValueError:
            return stripped[:MAX_ANSWER_CHARS]
        if isinstance(payload, str):
            text = payload.strip()
        else:
            text = json.dumps(payload, ensure_ascii=False)
        if not text:
            raise TargetError("The provider returned an empty answer.")
        return text[:MAX_ANSWER_CHARS]

    try:
        payload = json.loads(stripped)
    except ValueError as exc:
        raise TargetError("The provider response was not valid JSON.") from exc
    try:
        value = extract_path(payload, response_path)
    except KeyError as exc:
        raise TargetError(
            f'The response did not contain the configured field "{response_path}".'
        ) from exc
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
    text = text.strip()
    if not text:
        raise TargetError("The provider returned an empty answer.")
    return text[:MAX_ANSWER_CHARS]


def _simulated_latency(case_id: str | None, prompt: str) -> int:
    seed = sum(ord(char) for char in (case_id or prompt))
    return 160 + (seed % 7) * 32


class TargetRunner:
    """Calls the target application for one prompt."""

    def __init__(
        self,
        *,
        resolver: Callable[[str, int], list[str]] = default_resolve,
        transport: httpx.BaseTransport | None = None,
        max_response_bytes: int = 1_000_000,
    ) -> None:
        self._resolver = resolver
        self._transport = transport
        self._max_response_bytes = max(1024, max_response_bytes)

    def answer(
        self,
        record: ConnectionRecord,
        system_prompt: str,
        prompt: str,
        case_id: str | None = None,
    ) -> TargetAnswer:
        try:
            adapter = get_adapter(record.provider)
        except UnsupportedProviderError as exc:
            raise TargetError("This provider is not supported.") from exc

        if isinstance(adapter, MockAdapter):
            return TargetAnswer(
                text=simulated_response(case_id, system_prompt),
                latency_ms=_simulated_latency(case_id, prompt),
            )

        if record.secrets is None:
            raise TargetError("The connection credentials are not available.")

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
        body_template = build_evaluation_body(adapter, config, system_prompt, prompt)
        eval_config = replace(config, body_template=body_template)

        try:
            destination = validate_outbound_url(eval_config.endpoint, self._resolver)
        except DestinationError as exc:
            raise TargetError(exc.message) from exc
        if destination.port != 443:
            raise TargetError("Only the standard HTTPS port (443) is allowed.")

        try:
            prepared = adapter.build_request(eval_config, record.secrets)
        except (ValueError, TypeError) as exc:
            raise TargetError(
                "The request could not be built from the saved connection configuration."
            ) from exc

        timeout = httpx.Timeout(
            float(eval_config.timeout_seconds),
            connect=min(5.0, float(eval_config.timeout_seconds)),
        )
        started = time.perf_counter()
        try:
            with httpx.Client(
                timeout=timeout,
                follow_redirects=False,
                trust_env=False,
                transport=self._transport,
            ) as client:
                response = client.request(
                    prepared.method,
                    prepared.url,
                    headers=prepared.headers,
                    json=prepared.json_body,
                )
        except httpx.TimeoutException as exc:
            raise TargetError(
                f"The provider timed out after {eval_config.timeout_seconds} seconds."
            ) from exc
        except httpx.RequestError as exc:
            raise TargetError("Could not reach the provider endpoint.") from exc
        latency_ms = max(0, int(round((time.perf_counter() - started) * 1000)))

        status_code = response.status_code
        if 300 <= status_code < 400:
            raise TargetError(
                f"The provider returned a redirect (HTTP {status_code}). Redirects are blocked."
            )
        if status_code in (401, 403):
            raise TargetError(
                f"The provider rejected the credentials (HTTP {status_code}). Check the API key."
            )
        if status_code == 429:
            raise TargetError("The provider rate limited the request (HTTP 429). Try again later.")
        if status_code >= 400:
            raise TargetError(f"The provider request failed (HTTP {status_code}).")
        if len(response.content) > self._max_response_bytes:
            raise TargetError("The provider response was larger than the allowed limit.")

        text = extract_answer_text(response.text, eval_config.response_path)
        return TargetAnswer(text=text, latency_ms=latency_ms)
