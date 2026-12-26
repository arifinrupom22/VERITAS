"""Server-side encryption for connection credentials (Fernet / AES-128-CBC + HMAC)."""

from __future__ import annotations

import contextlib
import json
import logging
import os
from dataclasses import dataclass, field
from pathlib import Path

from cryptography.fernet import Fernet, InvalidToken

logger = logging.getLogger(__name__)


@dataclass
class Secrets:
    """Plain secret values. Only held in memory for an operation and never returned."""

    api_key: str | None = None
    header_values: dict[str, str] = field(default_factory=dict)

    def all_values(self) -> list[str]:
        values = [self.api_key] if self.api_key else []
        values.extend(value for value in self.header_values.values() if value)
        return values


class SecretCipher:
    """Encrypts and decrypts the credential blob stored for a connection."""

    def __init__(self, key: str | bytes) -> None:
        key_bytes = key.encode("utf-8") if isinstance(key, str) else key
        self._fernet = Fernet(key_bytes)

    @staticmethod
    def generate_key() -> str:
        return Fernet.generate_key().decode("utf-8")

    def encrypt(self, secrets: Secrets) -> bytes:
        payload = json.dumps(
            {"api_key": secrets.api_key, "header_values": secrets.header_values},
            separators=(",", ":"),
        )
        return self._fernet.encrypt(payload.encode("utf-8"))

    def decrypt(self, token: bytes) -> Secrets:
        try:
            raw = self._fernet.decrypt(token)
        except InvalidToken as exc:
            raise ValueError(
                "Stored credentials could not be decrypted. The encryption key may have changed."
            ) from exc
        data = json.loads(raw.decode("utf-8"))
        header_values = data.get("header_values") or {}
        if not isinstance(header_values, dict):
            header_values = {}
        return Secrets(
            api_key=data.get("api_key") or None,
            header_values={str(key): str(value) for key, value in header_values.items()},
        )


def load_secret_cipher(
    environment: str, configured_key: str | None, data_dir: Path
) -> SecretCipher:
    """Load the encryption key.

    Production requires CONNECTION_ENCRYPTION_KEY. Development creates a local key
    file next to the database so the preview still stores encrypted credentials.
    """
    if configured_key and configured_key.strip():
        return SecretCipher(configured_key.strip())

    if environment.strip().lower() in {"production", "prod"}:
        raise RuntimeError(
            "CONNECTION_ENCRYPTION_KEY must be set before connection storage is used in production."
        )

    key_file = data_dir / "dev-encryption.key"
    data_dir.mkdir(parents=True, exist_ok=True)
    if key_file.exists():
        key = key_file.read_text(encoding="utf-8").strip()
    else:
        key = SecretCipher.generate_key()
        key_file.write_text(key, encoding="utf-8")
        with contextlib.suppress(OSError):
            os.chmod(key_file, 0o600)
        logger.warning(
            "Created a development encryption key at %s. Set CONNECTION_ENCRYPTION_KEY "
            "for any shared or production use.",
            key_file,
        )
    return SecretCipher(key)
