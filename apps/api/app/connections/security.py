"""Outbound destination and header validation (SSRF protection).

Rules:
- Real provider endpoints must use HTTPS on port 443.
- User info, fragments and blocked host names are rejected.
- Every host name is resolved with DNS; every resolved address must be public
  (not private, loopback, link-local, reserved, multicast or unspecified).
- Redirects are never followed (the test service sets ``follow_redirects=False``).
- Proxies from environment variables are ignored.
- Custom headers must be valid HTTP header names/values and must not override
  routing or framing headers.
"""

from __future__ import annotations

import ipaddress
import re
import socket
from dataclasses import dataclass
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from app.connections.schemas import ErrorCode, HttpMethod

HEADER_NAME_RE = re.compile(r"^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,64}$")
QUERY_PARAM_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]{0,63}$")
RESPONSE_PATH_RE = re.compile(r"^[A-Za-z0-9_-]+(?:\[\d+\])?(?:\.[A-Za-z0-9_-]+(?:\[\d+\])?)*$")
MOCK_SCHEME = "mock"

# Headers that can change routing, framing or proxy behaviour. Users may not set them.
FORBIDDEN_HEADERS = frozenset(
    {
        "host",
        "content-length",
        "transfer-encoding",
        "connection",
        "keep-alive",
        "upgrade",
        "te",
        "trailer",
        "proxy-authorization",
        "proxy-connection",
        "expect",
        "forwarded",
        "x-forwarded-for",
        "x-forwarded-host",
        "x-forwarded-proto",
        "x-real-ip",
        "via",
    }
)

BLOCKED_HOSTNAMES = frozenset(
    {
        "localhost",
        "metadata",
        "metadata.google.internal",
        "instance-data",
        "instance-data.ec2.internal",
        "host.docker.internal",
        "gateway.docker.internal",
    }
)
BLOCKED_HOST_SUFFIXES = (".localhost", ".local", ".internal", ".home.arpa", ".lan", ".localdomain")

_EXTRA_BLOCKED_NETWORKS = (
    ipaddress.ip_network("0.0.0.0/8"),
    ipaddress.ip_network("100.64.0.0/10"),
    ipaddress.ip_network("192.0.0.0/24"),
    ipaddress.ip_network("198.18.0.0/15"),
    ipaddress.ip_network("240.0.0.0/4"),
)

NO_BODY_METHODS = frozenset({HttpMethod.GET.value, HttpMethod.DELETE.value})


class DestinationError(Exception):
    """The destination URL is not allowed or cannot be resolved."""

    def __init__(self, code: ErrorCode, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class ValidatedDestination:
    url: str
    host: str
    port: int
    ips: tuple[str, ...]


def is_public_ip(value: str) -> bool:
    """True only for globally routable unicast addresses."""
    try:
        address = ipaddress.ip_address(value)
    except ValueError:
        return False
    if isinstance(address, ipaddress.IPv6Address) and address.ipv4_mapped is not None:
        address = address.ipv4_mapped
    if (
        not address.is_global
        or address.is_private
        or address.is_loopback
        or address.is_link_local
        or address.is_multicast
        or address.is_reserved
        or address.is_unspecified
    ):
        return False
    for network in _EXTRA_BLOCKED_NETWORKS:
        if address.version == network.version and address in network:
            return False
    return True


def _is_blocked_hostname(host: str) -> bool:
    if host in BLOCKED_HOSTNAMES:
        return True
    if any(host.endswith(suffix) for suffix in BLOCKED_HOST_SUFFIXES):
        return True
    # Shorthand numeric hosts (for example "127.1") are loopback/internal forms.
    if re.fullmatch(r"[0-9.]+", host):
        return True
    # Single-label names (for example "intranet") are almost always internal.
    return "." not in host


def default_resolve(host: str, port: int) -> list[str]:
    """Resolve a host name to its addresses. Raises OSError when DNS fails."""
    infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    ordered: list[str] = []
    for info in infos:
        address = str(info[4][0])
        if address not in ordered:
            ordered.append(address)
    return ordered


def validate_destination_shape(url: str) -> tuple[str, str, int]:
    """Check URL structure without DNS. Returns (normalized_url, host, port)."""
    if any(ord(char) < 0x20 or ord(char) == 0x7F for char in url):
        raise DestinationError(
            ErrorCode.blocked_destination,
            "The endpoint URL must not contain control characters or line breaks.",
        )
    try:
        parts = urlsplit(url)
        port = parts.port or 443
    except ValueError as exc:
        raise DestinationError(
            ErrorCode.blocked_destination, "The endpoint URL is not valid."
        ) from exc

    if parts.scheme.lower() != "https":
        raise DestinationError(
            ErrorCode.blocked_destination,
            "Only HTTPS endpoints are allowed. Plain HTTP and other schemes are blocked.",
        )
    if parts.username is not None or parts.password is not None:
        raise DestinationError(
            ErrorCode.blocked_destination,
            "The endpoint URL must not contain a user name or password.",
        )
    if parts.fragment:
        raise DestinationError(
            ErrorCode.blocked_destination, "The endpoint URL must not contain a fragment."
        )
    host = (parts.hostname or "").lower().rstrip(".")
    if not host:
        raise DestinationError(
            ErrorCode.blocked_destination, "The endpoint URL must include a host name."
        )
    if "%" in host:
        raise DestinationError(
            ErrorCode.blocked_destination, "Scoped IPv6 addresses are not allowed."
        )
    if port != 443:
        raise DestinationError(
            ErrorCode.blocked_destination,
            "Only the standard HTTPS port (443) is allowed for outbound connections.",
        )
    if _is_blocked_hostname(host):
        raise DestinationError(
            ErrorCode.blocked_destination,
            "Local and internal host names are blocked. Use a public HTTPS endpoint.",
        )

    # Literal IP addresses are checked immediately, without DNS.
    try:
        literal = ipaddress.ip_address(host)
    except ValueError:
        literal = None
    if literal is not None and not is_public_ip(host):
        raise DestinationError(
            ErrorCode.blocked_destination,
            "Private, local and reserved IP addresses are blocked.",
        )

    netloc = f"[{host}]" if ":" in host else host
    normalized = urlunsplit((parts.scheme.lower(), netloc, parts.path or "/", parts.query, ""))
    return normalized, host, port


def validate_outbound_url(url: str, resolver=default_resolve) -> ValidatedDestination:
    """Full SSRF check: URL shape, DNS resolution and every resolved address."""
    normalized, host, port = validate_destination_shape(url)

    try:
        literal = ipaddress.ip_address(host)
    except ValueError:
        literal = None

    if literal is not None:
        ips = (str(literal),)
    else:
        try:
            resolved = resolver(host, port)
        except OSError as exc:
            raise DestinationError(
                ErrorCode.connection_failed, "The endpoint host name could not be resolved."
            ) from exc
        if not resolved:
            raise DestinationError(
                ErrorCode.connection_failed, "The endpoint host name could not be resolved."
            )
        ips = tuple(resolved)

    for ip in ips:
        if not is_public_ip(ip):
            raise DestinationError(
                ErrorCode.blocked_destination,
                "The endpoint resolves to a private, local or reserved IP address. "
                "This destination is blocked.",
            )

    return ValidatedDestination(url=normalized, host=host, port=port, ips=ips)


def append_query_params(url: str, params: dict[str, str]) -> str:
    """Add query parameters to a URL, keeping existing parameters."""
    if not params:
        return url
    parts = urlsplit(url)
    existing = [(key, value) for key, value in parse_qsl(parts.query, keep_blank_values=True)]
    existing.extend(params.items())
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(existing), parts.fragment))


def validate_header_name(name: str) -> str | None:
    """Return an error message, or None when the header name is valid."""
    if not HEADER_NAME_RE.fullmatch(name):
        return f'"{name}" is not a valid header name.'
    if name.lower() in FORBIDDEN_HEADERS:
        return f'The "{name}" header is managed by the server and cannot be set.'
    return None


def validate_header_value(name: str, value: str) -> str | None:
    """Return an error message, or None when the header value is valid."""
    if "\r" in value or "\n" in value or "\x00" in value:
        return f'The value for header "{name}" must be a single line without control characters.'
    if len(value) > 2048:
        return f'The value for header "{name}" is too long.'
    return None


def redact_secrets(text: str, secrets: list[str]) -> str:
    """Remove secret values from text and shorten it for safe display or logs."""
    cleaned = text
    for secret in secrets:
        if secret and len(secret) >= 3:
            cleaned = cleaned.replace(secret, "[redacted]")
    cleaned = re.sub(r"(?i)\bbearer\s+[A-Za-z0-9._~+/=-]+", "Bearer [redacted]", cleaned)
    cleaned = " ".join(cleaned.split())
    if len(cleaned) > 300:
        cleaned = cleaned[:297] + "..."
    return cleaned
