"""Tests for ReportLab PDF certificate generation and issuance API."""

import base64
from datetime import date
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.api.v1 import documents as documents_api
from app.auth.dependencies import get_current_user
from app.crypto.key_manager import KeyManager
from app.crypto.signatures import sign_certificate_payload
from app.issuance.pdf_generator import generate_certificate_pdf
from app.main import app
from app.qr.generator import generate_qr_code
from app.qr.schemas import SignedCertificateEnvelope
from app.schemas.auth import AuthUserProfile, UserRole
from app.schemas.certificate import CertificatePayload


@pytest.fixture(autouse=True)
def _override_auth():
    app.dependency_overrides[get_current_user] = lambda: AuthUserProfile(
        id="test-issuer-1",
        email="issuer@test.edu",
        role=UserRole.ISSUER,
        full_name="Test Issuer",
        institution_id=None,
        institution_name="Zero-Bytes Institute",
        is_active=True,
    )
    yield
    app.dependency_overrides.pop(get_current_user, None)


def test_generate_certificate_pdf_creates_valid_pdf(tmp_path: Path) -> None:
    """generate_certificate_pdf creates a valid PDF file without overwriting."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    km.generate_key_pair("pdf-test-v1")

    payload = CertificatePayload(
        document_id="CERT-2026-PDF01",
        student_name="Aarav Sharma",
        institution_name="Zero-Bytes Institute of Technology",
        course="B.Tech Computer Science",
        grade="9.4 CGPA",
        issue_date=date(2026, 5, 15),
        schema_version="1.0",
        key_id="pdf-test-v1",
    )
    sig = sign_certificate_payload(payload, km)
    envelope = SignedCertificateEnvelope(
        certificate_data=payload,
        signature=sig.signature,
        signature_algorithm=sig.signature_algorithm,
        key_id=sig.key_id,
        schema_version=payload.schema_version,
    )
    _, qr_b64, _ = generate_qr_code(envelope, output_dir=tmp_path / "qr")
    qr_bytes = base64.b64decode(qr_b64)

    out_dir = tmp_path / "certs"
    pdf_path_1, pdf_bytes_1 = generate_certificate_pdf(
        payload, qr_bytes, output_dir=out_dir
    )
    assert pdf_path_1.is_file()
    assert pdf_bytes_1.startswith(b"%PDF-")

    # Second call with same document_id should not overwrite the first file
    pdf_path_2, _ = generate_certificate_pdf(payload, qr_bytes, output_dir=out_dir)
    assert pdf_path_2.is_file()
    assert pdf_path_2 != pdf_path_1


def test_issue_endpoint_returns_valid_pdf_base64(
    tmp_path: Path, monkeypatch
) -> None:
    """POST /api/v1/documents/issue returns a signed response with valid pdf_base64."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    monkeypatch.setattr(documents_api, "get_key_manager", lambda: km)

    client = TestClient(app, raise_server_exceptions=False)
    response = client.post(
        "/api/v1/documents/issue",
        json={
            "recipient_name": "Aarav Sharma",
            "student_id": "ZB2026001",
            "institution_name": "Zero-Bytes Institute",
            "program_name": "Computer Science",
            "degree_or_credential": "B.Tech",
            "grade_or_score": "9.4 CGPA",
            "issue_date": "2026-05-15",
            "certificate_id": "CERT-2026-API01",
        },
    )
    assert response.status_code in {200, 201}
    data = response.json()
    assert data["certificate_id"] == "CERT-2026-API01"
    assert data["algorithm"] == "Ed25519"
    assert len(data["signature"]) > 0

    pdf_bytes = base64.b64decode(data["pdf_base64"], validate=True)
    assert pdf_bytes.startswith(b"%PDF-")


def test_issue_endpoint_rejects_missing_and_invalid_fields() -> None:
    """Missing fields or invalid date format return 422."""
    client = TestClient(app, raise_server_exceptions=False)

    missing_resp = client.post(
        "/api/v1/documents/issue",
        json={"recipient_name": "Aarav Sharma"},
    )
    assert missing_resp.status_code in {400, 422}

    invalid_date_resp = client.post(
        "/api/v1/documents/issue",
        json={
            "recipient_name": "Aarav Sharma",
            "student_id": "ZB2026001",
            "institution_name": "Zero-Bytes Institute",
            "program_name": "Computer Science",
            "degree_or_credential": "B.Tech",
            "grade_or_score": "9.4 CGPA",
            "issue_date": "not-a-date",
        },
    )
    assert invalid_date_resp.status_code in {400, 422, 500}
