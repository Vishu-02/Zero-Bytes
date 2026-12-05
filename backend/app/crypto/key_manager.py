"""Ed25519 key-pair generation, persistence, and lookup by key_id.

Note: Local PEM file storage is intended for local development and testing only.
Production deployments should use a dedicated KMS or HSM.
"""

import os
import re
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import (
    Ed25519PrivateKey,
    Ed25519PublicKey,
)

_KEY_ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]+$")


class KeyNotFoundError(FileNotFoundError):
    """Raised when a requested key_id does not exist in the key store."""


class KeyManager:
    """Manages Ed25519 private and public keys keyed by `key_id`."""

    def __init__(self, keys_dir: Path | str | None = None) -> None:
        if keys_dir is None:
            default_dir = Path(__file__).resolve().parents[2] / "keys"
            keys_dir = os.getenv("DOCUPROOF_KEYS_DIR", str(default_dir))
        self.keys_dir = Path(keys_dir)

    @staticmethod
    def _validate_key_id(key_id: str) -> None:
        if not key_id or not _KEY_ID_PATTERN.match(key_id):
            raise ValueError(
                "Invalid key_id: must be non-empty and contain only "
                "alphanumeric characters, hyphens, or underscores."
            )

    def _private_key_path(self, key_id: str) -> Path:
        self._validate_key_id(key_id)
        return self.keys_dir / f"{key_id}.private.pem"

    def _public_key_path(self, key_id: str) -> Path:
        self._validate_key_id(key_id)
        return self.keys_dir / f"{key_id}.public.pem"

    def generate_key_pair(
        self, key_id: str, *, overwrite: bool = False
    ) -> tuple[Ed25519PrivateKey, Ed25519PublicKey]:
        """Generate and persist an Ed25519 key pair for `key_id`.

        Raises FileExistsError if a private key for `key_id` already exists
        and `overwrite` is False.
        """
        private_path = self._private_key_path(key_id)
        public_path = self._public_key_path(key_id)

        if private_path.exists() and not overwrite:
            raise FileExistsError(
                f"Private key for key_id '{key_id}' already exists."
            )

        self.keys_dir.mkdir(parents=True, exist_ok=True)

        private_key = Ed25519PrivateKey.generate()
        public_key = private_key.public_key()

        private_pem = private_key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.PKCS8,
            encryption_algorithm=serialization.NoEncryption(),
        )
        public_pem = public_key.public_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PublicFormat.SubjectPublicKeyInfo,
        )

        private_path.write_bytes(private_pem)
        os.chmod(private_path, 0o600)

        public_path.write_bytes(public_pem)
        os.chmod(public_path, 0o644)

        return private_key, public_key

    def load_private_key(self, key_id: str) -> Ed25519PrivateKey:
        """Load the Ed25519 private key for `key_id`."""
        private_path = self._private_key_path(key_id)
        if not private_path.is_file():
            raise KeyNotFoundError(f"Private key not found for key_id '{key_id}'.")

        loaded = serialization.load_pem_private_key(
            private_path.read_bytes(), password=None
        )
        if not isinstance(loaded, Ed25519PrivateKey):
            raise TypeError(f"Key '{key_id}' is not an Ed25519 private key.")
        return loaded

    def load_public_key(self, key_id: str) -> Ed25519PublicKey:
        """Load the trusted Ed25519 public key for `key_id`."""
        public_path = self._public_key_path(key_id)
        if not public_path.is_file():
            raise KeyNotFoundError(f"Public key not found for key_id '{key_id}'.")

        loaded = serialization.load_pem_public_key(public_path.read_bytes())
        if not isinstance(loaded, Ed25519PublicKey):
            raise TypeError(f"Key '{key_id}' is not an Ed25519 public key.")
        return loaded

    def get_or_create_dev_key(self, key_id: str) -> Ed25519PrivateKey:
        """Load an existing development private key or generate it once."""
        try:
            return self.load_private_key(key_id)
        except KeyNotFoundError:
            private_key, _ = self.generate_key_pair(key_id, overwrite=False)
            return private_key
