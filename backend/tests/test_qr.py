"""Tests for QR code generation, decoding, and Ed25519 verification."""

import io
from datetime import date
from pathlib import Path

import qrcode
from fastapi.testclient import TestClient
from PIL import Image

from app.api.v1 import qr as qr_api
from app.crypto.key_manager import KeyManager
from app.crypto.signatures import sign_certificate_payload
from app.main import app
from app.qr.decoder import decode_and_verify_qr, decode_qr_image_bytes
from app.qr.generator import generate_qr_code
from app.qr.schemas import SignedCertificateEnvelope
from app.schemas.certificate import CertificatePayload


def _sample_payload(key_id: str = "qr-test-v1") -> CertificatePayload:
    return CertificatePayload(
        document_id="CERT-2026-QR01",
        student_name="Aarav Sharma",
        institution_name="Zero-Bytes Institute of Technology",
        course="B.Tech Computer Science",
        grade="9.4 CGPA",
        issue_date=date(2026, 5, 15),
        schema_version="1.0",
        key_id=key_id,
    )


def _signed_envelope(
    km: KeyManager, key_id: str = "qr-test-v1"
) -> SignedCertificateEnvelope:
    payload = _sample_payload(key_id=key_id)
    sig = sign_certificate_payload(payload, km)
    return SignedCertificateEnvelope(
        certificate_data=payload,
        signature=sig.signature,
        signature_algorithm=sig.signature_algorithm,
        key_id=sig.key_id,
        schema_version=payload.schema_version,
    )


def _raw_qr_png(text: str) -> bytes:
    img = qrcode.make(text)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_qr_generate_and_decode_valid_signed_payload(tmp_path: Path) -> None:
    """Generated QR code decodes and passes Ed25519 signature verification."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    km.generate_key_pair("qr-test-v1")
    envelope = _signed_envelope(km, "qr-test-v1")

    out_path, png_b64, _ = generate_qr_code(envelope, output_dir=tmp_path / "qr")
    assert out_path.is_file()
    assert len(png_b64) > 0

    result = decode_and_verify_qr(out_path.read_bytes(), km)
    assert result.decoded is True
    assert result.signature_valid is True
    assert result.document_id == "CERT-2026-QR01"
    assert result.key_id == "qr-test-v1"
    assert result.certificate_data is not None
    assert result.certificate_data.student_name == "Aarav Sharma"


def test_qr_decode_rejects_modified_certificate_data(tmp_path: Path) -> None:
    """Tampering with certificate_data inside the QR fails signature verification."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    km.generate_key_pair("qr-test-v1")
    envelope = _signed_envelope(km, "qr-test-v1")

    tampered_payload = envelope.certificate_data.model_copy(
        update={"student_name": "Tampered Student"}
    )
    tampered_envelope = envelope.model_copy(
        update={"certificate_data": tampered_payload}
    )
    out_path, _, _ = generate_qr_code(
        tampered_envelope, output_dir=tmp_path / "qr"
    )

    result = decode_and_verify_qr(out_path.read_bytes(), km)
    assert result.decoded is True
    assert result.signature_valid is False
    assert result.certificate_data is None


def test_qr_decode_rejects_invalid_signature(tmp_path: Path) -> None:
    """An invalid signature inside the QR fails verification."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    km.generate_key_pair("qr-test-v1")
    envelope = _signed_envelope(km, "qr-test-v1")

    bad_envelope = envelope.model_copy(update={"signature": "AAAA" * 21 + "AA=="})
    out_path, _, _ = generate_qr_code(bad_envelope, output_dir=tmp_path / "qr")

    result = decode_and_verify_qr(out_path.read_bytes(), km)
    assert result.decoded is True
    assert result.signature_valid is False


def test_qr_decode_rejects_unknown_key_id(tmp_path: Path) -> None:
    """A QR referencing an unknown key_id fails verification."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    km.generate_key_pair("qr-test-v1")
    envelope = _signed_envelope(km, "qr-test-v1")

    unknown_key_envelope = envelope.model_copy(update={"key_id": "unknown-key"})
    out_path, _, _ = generate_qr_code(
        unknown_key_envelope, output_dir=tmp_path / "qr"
    )

    result = decode_and_verify_qr(out_path.read_bytes(), km)
    assert result.decoded is True
    assert result.signature_valid is False


def test_qr_decode_handles_malformed_json(tmp_path: Path) -> None:
    """A QR containing non-JSON text returns decoded=False gracefully."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    png_bytes = _raw_qr_png("not-json-at-all{{{")

    result = decode_and_verify_qr(png_bytes, km)
    assert result.decoded is False
    assert result.signature_valid is False
    assert "JSON" in result.verification_message


def test_qr_decode_handles_invalid_image(tmp_path: Path) -> None:
    """Non-image bytes are rejected gracefully."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    result = decode_and_verify_qr(b"this-is-not-an-image", km)
    assert result.decoded is False
    assert result.signature_valid is False


def test_qr_decode_handles_missing_qr_code(tmp_path: Path) -> None:
    """A valid PNG with no QR code returns decoded=False gracefully."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    blank = Image.new("RGB", (200, 200), color="white")
    buf = io.BytesIO()
    blank.save(buf, format="PNG")

    result = decode_and_verify_qr(buf.getvalue(), km)
    assert result.decoded is False
    assert result.signature_valid is False
    assert "No QR code" in result.verification_message


def test_qr_api_generate_and_decode_endpoints(
    tmp_path: Path, monkeypatch
) -> None:
    """POST /api/v1/qr/generate and POST /api/v1/qr/decode work end-to-end."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    km.generate_key_pair("qr-test-v1")
    monkeypatch.setattr(qr_api, "get_key_manager", lambda: km)

    envelope = _signed_envelope(km, "qr-test-v1")
    client = TestClient(app)

    gen_resp = client.post(
        "/api/v1/qr/generate", json=envelope.model_dump(mode="json")
    )
    assert gen_resp.status_code == 200
    gen_data = gen_resp.json()
    assert gen_data["document_id"] == "CERT-2026-QR01"

    qr_bytes = Path(gen_data["qr_image_path"]).read_bytes()
    dec_resp = client.post(
        "/api/v1/qr/decode",
        files={"file": ("cert.png", qr_bytes, "image/png")},
    )
    assert dec_resp.status_code == 200
    dec_data = dec_resp.json()
    assert dec_data["decoded"] is True
    assert dec_data["signature_valid"] is True
    assert dec_data["document_id"] == "CERT-2026-QR01"
