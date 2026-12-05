"""Ed25519 signing and verification for DocuProof certificates."""

import base64
import binascii

from cryptography.exceptions import InvalidSignature
from pydantic import BaseModel

from app.crypto.canonicalization import canonicalize_certificate_payload
from app.crypto.key_manager import KeyManager, KeyNotFoundError
from app.schemas.certificate import CertificatePayload


class SignatureResult(BaseModel):
    """Structured output of signing a CertificatePayload."""

    signature: str
    signature_algorithm: str = "Ed25519"
    key_id: str


class SignatureVerificationResult(BaseModel):
    """Structured output of verifying a CertificatePayload signature."""

    valid: bool
    key_id: str
    reason: str


def sign_certificate_payload(
    payload: CertificatePayload, key_manager: KeyManager
) -> SignatureResult:
    """Canonicalize and sign a CertificatePayload with the Ed25519 private key."""
    canonical_bytes = canonicalize_certificate_payload(payload)
    private_key = key_manager.load_private_key(payload.key_id)
    raw_signature = private_key.sign(canonical_bytes)
    signature_b64 = base64.b64encode(raw_signature).decode("ascii")
    return SignatureResult(
        signature=signature_b64,
        signature_algorithm="Ed25519",
        key_id=payload.key_id,
    )


def verify_certificate_signature(
    payload: CertificatePayload,
    signature_b64: str,
    key_id: str,
    key_manager: KeyManager,
) -> SignatureVerificationResult:
    """Verify a Base64-encoded Ed25519 signature against a CertificatePayload."""
    try:
        public_key = key_manager.load_public_key(key_id)
    except (KeyNotFoundError, ValueError, TypeError) as exc:
        return SignatureVerificationResult(
            valid=False,
            key_id=key_id,
            reason=f"Public key lookup failed: {exc}",
        )

    try:
        raw_signature = base64.b64decode(signature_b64, validate=True)
    except (binascii.Error, ValueError):
        return SignatureVerificationResult(
            valid=False,
            key_id=key_id,
            reason="Invalid Base64 signature encoding.",
        )

    canonical_bytes = canonicalize_certificate_payload(payload)
    try:
        public_key.verify(raw_signature, canonical_bytes)
    except InvalidSignature:
        return SignatureVerificationResult(
            valid=False,
            key_id=key_id,
            reason="Ed25519 signature verification failed.",
        )

    return SignatureVerificationResult(
        valid=True,
        key_id=key_id,
        reason="Ed25519 signature is valid.",
    )
