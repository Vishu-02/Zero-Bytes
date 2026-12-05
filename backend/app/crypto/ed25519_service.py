"""Ed25519 key management, canonical JSON serialization, signing, and verification."""

from __future__ import annotations

import base64
import json
import os
from pathlib import Path
from typing import Any, Optional

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import (
    Ed25519PrivateKey,
    Ed25519PublicKey,
)

from app.schemas.certificates import SignatureCheck, SignatureCheckStatus

DEFAULT_KEY_ID = "issuer-ed25519-2026-v1"
DEFAULT_ISSUER_ID = "demo-university"


def get_active_key_id() -> str:
    return os.getenv("ACTIVE_KEY_ID", DEFAULT_KEY_ID).strip() or DEFAULT_KEY_ID


def get_issuer_id() -> str:
    return os.getenv("ISSUER_ID", DEFAULT_ISSUER_ID).strip() or DEFAULT_ISSUER_ID


def _get_private_key_path() -> Path:
    return Path(os.getenv("ED25519_PRIVATE_KEY_PATH", "./data/keys/issuer_private.pem"))


def _get_public_keys_dir() -> Path:
    return Path(os.getenv("ED25519_PUBLIC_KEYS_DIR", "./data/keys/public"))


def canonicalize_json(payload: dict[str, Any]) -> bytes:
    """Serialize a dictionary into deterministic canonical UTF-8 JSON bytes."""
    return json.dumps(
        payload,
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    ).encode("utf-8")


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode(encoded + padding)


def ensure_signing_keypair() -> tuple[Ed25519PrivateKey, str]:
    """Load the backend Ed25519 private key or generate a local dev keypair if absent."""
    key_id = get_active_key_id()
    priv_path = _get_private_key_path()
    pub_dir = _get_public_keys_dir()
    pub_path = pub_dir / f"{key_id}.pem"

    if priv_path.is_file():
        private_key = serialization.load_pem_private_key(priv_path.read_bytes(), password=None)
        if not isinstance(private_key, Ed25519PrivateKey):
            raise TypeError("Configured private key is not an Ed25519 key.")
        if not pub_path.is_file():
            pub_dir.mkdir(parents=True, exist_ok=True)
            pub_pem = private_key.public_key().public_bytes(
                encoding=serialization.Encoding.PEM,
                format=serialization.PublicFormat.SubjectPublicKeyInfo,
            )
            pub_path.write_bytes(pub_pem)
        return private_key, key_id

    private_key = Ed25519PrivateKey.generate()
    priv_path.parent.mkdir(parents=True, exist_ok=True)
    pub_dir.mkdir(parents=True, exist_ok=True)

    priv_pem = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )
    pub_pem = private_key.public_key().public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    )
    priv_path.write_bytes(priv_pem)
    pub_path.write_bytes(pub_pem)
    return private_key, key_id


def load_public_key_by_id(key_id: str) -> Optional[Ed25519PublicKey]:
    """Resolve a trusted Ed25519 public key by key_id."""
    safe_key_id = Path(key_id).name
    if safe_key_id != key_id or not safe_key_id:
        return None
    pub_path = _get_public_keys_dir() / f"{safe_key_id}.pem"
    if not pub_path.is_file():
        # Ensure active keypair exists if checking against active key_id
        if safe_key_id == get_active_key_id():
            priv, _ = ensure_signing_keypair()
            return priv.public_key()
        return None
    loaded = serialization.load_pem_public_key(pub_path.read_bytes())
    return loaded if isinstance(loaded, Ed25519PublicKey) else None


def sign_canonical_payload(payload: dict[str, Any]) -> tuple[str, str]:
    """Sign a canonical JSON payload with the backend Ed25519 private key."""
    private_key, key_id = ensure_signing_keypair()
    canonical_bytes = canonicalize_json(payload)
    signature_bytes = private_key.sign(canonical_bytes)
    return _b64url_encode(signature_bytes), key_id


def verify_signed_envelope(envelope: dict[str, Any]) -> SignatureCheck:
    """Verify an Ed25519 signed QR envelope before trusting any payload fields."""
    algorithm = envelope.get("algorithm")
    signature_b64 = envelope.get("signature")
    payload = envelope.get("payload")

    if not isinstance(payload, dict) or not isinstance(signature_b64, str):
        return SignatureCheck(
            status=SignatureCheckStatus.INVALID,
            signature_valid=False,
            algorithm=str(algorithm) if algorithm else None,
            message="Signed QR envelope is missing payload or signature.",
        )

    key_id = payload.get("key_id")
    if algorithm != "Ed25519":
        return SignatureCheck(
            status=SignatureCheckStatus.INVALID,
            signature_valid=False,
            key_id=str(key_id) if key_id else None,
            algorithm=str(algorithm) if algorithm else None,
            message=f"Unsupported signature algorithm '{algorithm}'. Expected Ed25519.",
        )

    if not isinstance(key_id, str) or not key_id.strip():
        return SignatureCheck(
            status=SignatureCheckStatus.UNKNOWN_KEY,
            signature_valid=False,
            algorithm="Ed25519",
            message="Signed payload is missing key_id.",
        )

    public_key = load_public_key_by_id(key_id)
    if public_key is None:
        return SignatureCheck(
            status=SignatureCheckStatus.UNKNOWN_KEY,
            signature_valid=False,
            key_id=key_id,
            algorithm="Ed25519",
            message=f"Trusted public key for key_id '{key_id}' was not found.",
        )

    try:
        signature_bytes = _b64url_decode(signature_b64)
        canonical_bytes = canonicalize_json(payload)
        public_key.verify(signature_bytes, canonical_bytes)
        return SignatureCheck(
            status=SignatureCheckStatus.VALID,
            signature_valid=True,
            key_id=key_id,
            algorithm="Ed25519",
            message=f"Ed25519 signature verified against trusted issuer public key '{key_id}'.",
        )
    except (InvalidSignature, ValueError):
        return SignatureCheck(
            status=SignatureCheckStatus.INVALID,
            signature_valid=False,
            key_id=key_id,
            algorithm="Ed25519",
            message="Ed25519 signature verification failed; payload or signature may have been tampered with.",
        )
