"""Cryptographic primitives for DocuProof (canonicalization, Ed25519 keys, signing)."""

from app.crypto.canonicalization import canonicalize_certificate_payload
from app.crypto.key_manager import KeyManager, KeyNotFoundError
from app.crypto.signatures import (
    SignatureResult,
    SignatureVerificationResult,
    sign_certificate_payload,
    verify_certificate_signature,
)

__all__ = [
    "KeyManager",
    "KeyNotFoundError",
    "SignatureResult",
    "SignatureVerificationResult",
    "canonicalize_certificate_payload",
    "sign_certificate_payload",
    "verify_certificate_signature",
]
