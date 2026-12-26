"""Security validation tests: SSRF protection, headers, redaction and encryption."""

from __future__ import annotations

import pytest

from app.connections.crypto import SecretCipher, Secrets
from app.connections.schemas import ErrorCode
from app.connections.security import (
    DestinationError,
    redact_secrets,
    validate_header_name,
    validate_header_value,
    validate_outbound_url,
)
from tests.conftest import fake_resolver


def blocked_code(url: str, resolver=fake_resolver) -> ErrorCode | None:
    try:
        validate_outbound_url(url, resolver)
    except DestinationError as exc:
        return exc.code
    return None


@pytest.mark.parametrize(
    "url",
    [
        "http://api.openai.com/v1/chat/completions",
        "ftp://api.openai.com/file",
        "file:///etc/passwd",
        "gopher://api.openai.com/",
        "https://localhost/v1",
        "https://api.localhost/v1",
        "https://metadata.google.internal/computeMetadata/v1/",
        "https://api.internal/v1",
        "https://printer.local/v1",
        "https://intranet/v1",
        "https://127.0.0.1/v1",
        "https://127.1/v1",
        "https://10.0.0.5/v1",
        "https://172.16.0.1/v1",
        "https://192.168.1.10/v1",
        "https://169.254.169.254/latest/meta-data/",
        "https://0.0.0.0/v1",
        "https://100.64.0.1/v1",
        "https://[::1]/v1",
        "https://[::ffff:127.0.0.1]/v1",
        "https://[fe80::1]/v1",
        "https://api.openai.com:8443/v1",
        "https://user:pass@api.openai.com/v1",
        "https://api.openai.com/v1#fragment",
        "https://api.openai.com/v1?x=\r\nInjected: 1",
        "not a url",
        "",
    ],
)
def test_outbound_urls_are_blocked(url: str) -> None:
    assert blocked_code(url) == ErrorCode.blocked_destination


def test_dns_answer_with_private_ip_is_blocked() -> None:
    assert blocked_code("https://private.example.test/api") == ErrorCode.blocked_destination
    assert blocked_code("https://mixed.example.test/api") == ErrorCode.blocked_destination


def test_unresolvable_host_returns_connection_failed() -> None:
    assert blocked_code("https://unknown.example.test/api") == ErrorCode.connection_failed


def test_public_https_url_is_allowed() -> None:
    destination = validate_outbound_url("https://api.openai.com/v1/chat/completions", fake_resolver)
    assert destination.host == "api.openai.com"
    assert destination.port == 443
    assert destination.ips == (fake_resolver("api.openai.com", 443)[0],)


def test_header_name_validation() -> None:
    assert validate_header_name("X-Team-Id") is None
    assert validate_header_name("Host") is not None
    assert validate_header_name("content-length") is not None
    assert validate_header_name("X-Forwarded-For") is not None
    assert validate_header_name("Bad Header") is not None
    assert validate_header_name("X-Bad\r\nInjected") is not None


def test_header_value_validation() -> None:
    assert validate_header_value("X-Team", "alpha") is None
    assert validate_header_value("X-Team", "line1\r\nline2") is not None
    assert validate_header_value("X-Team", "x" * 2049) is not None


def test_redact_secrets_removes_values_and_tokens() -> None:
    text = "Bad key sk-secret-1234 and Authorization: Bearer abc.def-123 plus sk-secret-1234"
    cleaned = redact_secrets(text, ["sk-secret-1234"])
    assert "sk-secret-1234" not in cleaned
    assert "abc.def-123" not in cleaned
    assert "[redacted]" in cleaned


def test_secrets_are_encrypted_at_rest_and_round_trip() -> None:
    cipher = SecretCipher(SecretCipher.generate_key())
    secrets = Secrets(api_key="sk-live-secret-value", header_values={"X-Team": "team-secret"})
    token = cipher.encrypt(secrets)

    assert b"sk-live-secret-value" not in token
    assert b"team-secret" not in token
    restored = cipher.decrypt(token)
    assert restored.api_key == "sk-live-secret-value"
    assert restored.header_values == {"X-Team": "team-secret"}


def test_wrong_key_cannot_decrypt() -> None:
    cipher = SecretCipher(SecretCipher.generate_key())
    other = SecretCipher(SecretCipher.generate_key())
    token = cipher.encrypt(Secrets(api_key="sk-secret"))
    with pytest.raises(ValueError, match="could not be decrypted"):
        other.decrypt(token)
