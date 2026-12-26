"""Shared fixtures for Phase 03 connection tests."""

from __future__ import annotations

import httpx
import pytest

from app.connections.crypto import SecretCipher
from app.connections.service import ConnectionService, SlidingWindowRateLimiter
from app.connections.store import ConnectionStore

PUBLIC_IP = "93.184.216.34"
PUBLIC_HOSTS = {
    "api.openai.com",
    "generativelanguage.googleapis.com",
    "api.example.test",
    "custom.example.test",
}


def fake_resolver(host: str, port: int) -> list[str]:
    """Deterministic DNS for tests. Never touches the real network."""
    if host in PUBLIC_HOSTS:
        return [PUBLIC_IP]
    if host == "private.example.test":
        return ["10.0.0.7"]
    if host == "mixed.example.test":
        return [PUBLIC_IP, "127.0.0.1"]
    raise OSError("DNS lookup failed")


def no_network(request: httpx.Request) -> httpx.Response:
    raise AssertionError(f"Unexpected outbound request to {request.url.host}")


def make_service(
    store: ConnectionStore,
    handler=no_network,
    *,
    rate_limit: int = 100,
    resolver=fake_resolver,
) -> ConnectionService:
    return ConnectionService(
        store,
        resolver=resolver,
        transport=httpx.MockTransport(handler),
        rate_limiter=SlidingWindowRateLimiter(limit=rate_limit, window_seconds=60),
    )


@pytest.fixture
def store(tmp_path) -> ConnectionStore:
    cipher = SecretCipher(SecretCipher.generate_key())
    return ConnectionStore(tmp_path / "connections.db", cipher)
