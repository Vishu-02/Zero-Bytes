"""Comprehensive tests for DocuProof Ed25519 cryptography and canonicalization."""

from datetime import date
from pathlib import Path

import pytest

from app.crypto.canonicalization import canonicalize_certificate_payload
from app.crypto.key_manager import KeyManager
from app.crypto.signatures import (
    sign_certificate_payload,
    verify_certificate_signature,
)
from app.schemas.certificate import CertificatePayload


def _sample_payload(key_id: str = "test-key-v1") -> CertificatePayload:
    return CertificatePayload(
        document_id="CERT-2026-0001",
        student_name="Aarav Sharma",
        institution_name="Zero-Bytes Institute of Technology",
        course="B.Tech Computer Science",
        grade="9.4 CGPA",
        issue_date=date(2026, 5, 15),
        schema_version="1.0",
        key_id=key_id,
    )


def test_key_generation_and_persistence(tmp_path: Path) -> None:
    """Generated keys are persisted to disk and can be reloaded."""
    km = KeyManager(keys_dir=tmp_path)
    km.generate_key_pair("issuer-2026-v1")

    private_path = tmp_path / "issuer-2026-v1.private.pem"
    public_path = tmp_path / "issuer-2026-v1.public.pem"
    assert private_path.is_file()
    assert public_path.is_file()

    # Never silently replace an existing private key
    with pytest.raises(FileExistsError):
        km.generate_key_pair("issuer-2026-v1")

    # Reloading returns valid Ed25519 keys
    km_reloaded = KeyManager(keys_dir=tmp_path)
    priv = km_reloaded.load_private_key("issuer-2026-v1")
    pub = km_reloaded.load_public_key("issuer-2026-v1")
    assert priv.public_key().public_bytes_raw() == pub.public_bytes_raw()


def test_get_or_create_dev_key_is_persistent(tmp_path: Path) -> None:
    """get_or_create_dev_key creates once and reuses the same key on subsequent calls."""
    km = KeyManager(keys_dir=tmp_path)
    first = km.get_or_create_dev_key("dev-v1")
    second = km.get_or_create_dev_key("dev-v1")
    assert first.public_key().public_bytes_raw() == second.public_key().public_bytes_raw()


def test_canonical_json_is_deterministic() -> None:
    """Identical certificate data produces identical canonical UTF-8 JSON bytes."""
    p1 = _sample_payload()
    p2 = _sample_payload()

    b1 = canonicalize_certificate_payload(p1)
    b2 = canonicalize_certificate_payload(p2)

    assert b1 == b2
    text = b1.decode("utf-8")
    assert '"issue_date":"2026-05-15"' in text
    assert '"signature"' not in text
    assert ": " not in text
    assert ", " not in text


def test_sign_and_verify_valid_certificate(tmp_path: Path) -> None:
    """Signing a valid CertificatePayload and verifying it succeeds."""
    km = KeyManager(keys_dir=tmp_path)
    km.generate_key_pair("test-key-v1")
    payload = _sample_payload("test-key-v1")

    sig_result = sign_certificate_payload(payload, km)
    assert sig_result.signature_algorithm == "Ed25519"
    assert sig_result.key_id == "test-key-v1"
    assert len(sig_result.signature) > 0

    verify_result = verify_certificate_signature(
        payload, sig_result.signature, sig_result.key_id, km
    )
    assert verify_result.valid is True
    assert verify_result.key_id == "test-key-v1"


@pytest.mark.parametrize(
    "field,new_value",
    [
        ("student_name", "Rohan Verma"),
        ("grade", "10.0 CGPA"),
        ("issue_date", date(2026, 6, 1)),
    ],
)
def test_verification_fails_on_tampered_fields(
    tmp_path: Path, field: str, new_value: object
) -> None:
    """Modifying student_name, grade, or issue_date invalidates the signature."""
    km = KeyManager(keys_dir=tmp_path)
    km.generate_key_pair("test-key-v1")
    payload = _sample_payload("test-key-v1")
    sig_result = sign_certificate_payload(payload, km)

    tampered = payload.model_copy(update={field: new_value})
    verify_result = verify_certificate_signature(
        tampered, sig_result.signature, sig_result.key_id, km
    )
    assert verify_result.valid is False


def test_verification_fails_with_incorrect_signature(tmp_path: Path) -> None:
    """A valid Base64 string of wrong signature bytes fails verification."""
    km = KeyManager(keys_dir=tmp_path)
    km.generate_key_pair("test-key-v1")
    payload = _sample_payload("test-key-v1")

    wrong_sig = "AAAA" * 21 + "AA=="
    verify_result = verify_certificate_signature(
        payload, wrong_sig, "test-key-v1", km
    )
    assert verify_result.valid is False


def test_verification_fails_with_incorrect_public_key(tmp_path: Path) -> None:
    """Verifying with a different key_id's public key fails."""
    km = KeyManager(keys_dir=tmp_path)
    km.generate_key_pair("key-a")
    km.generate_key_pair("key-b")

    payload = _sample_payload("key-a")
    sig_result = sign_certificate_payload(payload, km)

    verify_result = verify_certificate_signature(
        payload, sig_result.signature, "key-b", km
    )
    assert verify_result.valid is False


def test_verification_fails_on_unknown_key_id(tmp_path: Path) -> None:
    """Unknown key_id returns valid=False without raising."""
    km = KeyManager(keys_dir=tmp_path)
    payload = _sample_payload("missing-key")

    verify_result = verify_certificate_signature(
        payload, "AAAA", "missing-key", km
    )
    assert verify_result.valid is False
    assert "Public key lookup failed" in verify_result.reason


def test_verification_fails_on_invalid_base64(tmp_path: Path) -> None:
    """Invalid Base64 signature returns valid=False without raising."""
    km = KeyManager(keys_dir=tmp_path)
    km.generate_key_pair("test-key-v1")
    payload = _sample_payload("test-key-v1")

    verify_result = verify_certificate_signature(
        payload, "not-valid-base64!!!", "test-key-v1", km
    )
    assert verify_result.valid is False
    assert "Base64" in verify_result.reason
