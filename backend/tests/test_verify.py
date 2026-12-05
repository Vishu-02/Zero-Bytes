"""Tests for POST /api/v1/documents/verify (PDF & image QR + Ed25519 verification)."""

import base64
import io
import json
from pathlib import Path

import fitz
import pytest
from fastapi import Request
from fastapi.testclient import TestClient
from PIL import Image

from app.api.v1 import documents as documents_api
from app.auth.dependencies import get_current_user
from app.crypto.key_manager import KeyManager
from app.main import app
from app.qr.generator import generate_qr_code
from app.qr.schemas import SignedCertificateEnvelope
from app.schemas.auth import AuthUserProfile, UserRole


@pytest.fixture(autouse=True)
def _override_auth():
    def _mock_user(request: Request) -> AuthUserProfile:
        role = UserRole.VERIFIER if "/verify" in request.url.path else UserRole.ISSUER
        return AuthUserProfile(
            id="test-user-1",
            email="user@test.edu",
            role=role,
            full_name="Test User",
            institution_id=None,
            institution_name="Zero-Bytes Institute",
            is_active=True,
        )

    app.dependency_overrides[get_current_user] = _mock_user
    yield
    app.dependency_overrides.pop(get_current_user, None)


def test_verify_issued_pdf_succeeds(tmp_path: Path, monkeypatch) -> None:
    """Issuing a PDF and uploading it to /documents/verify returns signature_valid=True."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    monkeypatch.setattr(documents_api, "get_key_manager", lambda: km)

    client = TestClient(app)
    issue_resp = client.post(
        "/api/v1/documents/issue",
        json={
            "recipient_name": "Aarav Sharma",
            "student_id": "ZB2026001",
            "institution_name": "Zero-Bytes Institute",
            "program_name": "Computer Science",
            "degree_or_credential": "B.Tech",
            "grade_or_score": "9.4 CGPA",
            "issue_date": "2026-05-15",
            "certificate_id": "CERT-2026-VER01",
        },
    )
    assert issue_resp.status_code in {200, 201}
    pdf_bytes = base64.b64decode(issue_resp.json()["pdf_base64"])

    verify_resp = client.post(
        "/api/v1/documents/verify",
        files={"file": ("cert.pdf", pdf_bytes, "application/pdf")},
    )
    assert verify_resp.status_code == 200
    data = verify_resp.json()
    assert data["signature_check"]["signature_valid"] is True
    assert data["signed_payload"]["certificate_id"] == "CERT-2026-VER01"


def test_verify_rejects_unsupported_file_type() -> None:
    """Uploading a .txt file returns 400."""
    client = TestClient(app)
    resp = client.post(
        "/api/v1/documents/verify",
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )
    assert resp.status_code == 400


def test_verify_rejects_corrupted_pdf() -> None:
    """Uploading invalid bytes with .pdf extension returns 400."""
    client = TestClient(app)
    resp = client.post(
        "/api/v1/documents/verify",
        files={"file": ("bad.pdf", b"not-a-pdf", "application/pdf")},
    )
    assert resp.status_code == 400


def _issue_sample(client: TestClient, cert_id: str = "CERT-2026-SEC01") -> dict:
    resp = client.post(
        "/api/v1/documents/issue",
        json={
            "recipient_name": "Aarav Sharma",
            "student_id": "ZB2026001",
            "institution_name": "Zero-Bytes Institute",
            "program_name": "Computer Science",
            "degree_or_credential": "B.Tech",
            "grade_or_score": "9.4 CGPA",
            "issue_date": "2026-05-15",
            "certificate_id": cert_id,
        },
    )
    assert resp.status_code in {200, 201}
    return resp.json()


def _replace_pdf_text(pdf_bytes: bytes, old_text: str, new_text: str) -> bytes:
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    page = doc[0]
    rects = page.search_for(old_text)
    assert rects
    for rect in rects:
        page.add_redact_annot(rect, fill=(1, 1, 1))
    page.apply_redactions()
    for rect in rects:
        page.insert_text((rect.x0, rect.y1 - 3), new_text, fontsize=13, color=(0, 0, 0))
    out = doc.tobytes()
    doc.close()
    return out


def test_verify_detects_modified_student_name(tmp_path: Path, monkeypatch) -> None:
    """Tampering with visible student name in PDF triggers discrepancy_detected."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    monkeypatch.setattr(documents_api, "get_key_manager", lambda: km)
    client = TestClient(app)

    issued = _issue_sample(client, "CERT-2026-NAME01")
    tampered_pdf = _replace_pdf_text(
        base64.b64decode(issued["pdf_base64"]), "Aarav Sharma", "Rohan Verma"
    )
    resp = client.post(
        "/api/v1/documents/verify",
        files={"file": ("tampered_name.pdf", tampered_pdf, "application/pdf")},
    )
    assert resp.status_code in {200, 201}
    data = resp.json()
    assert data["overall_status"] == "discrepancy_detected"
    assert data["signature_valid"] is True
    assert any(d["field"] == "recipient_name" for d in data["discrepancies"])


def test_verify_detects_modified_grade(tmp_path: Path, monkeypatch) -> None:
    """Tampering with visible grade in PDF triggers discrepancy_detected."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    monkeypatch.setattr(documents_api, "get_key_manager", lambda: km)
    client = TestClient(app)

    issued = _issue_sample(client, "CERT-2026-GRADE01")
    tampered_pdf = _replace_pdf_text(
        base64.b64decode(issued["pdf_base64"]), "9.4 CGPA", "9.9 CGPA"
    )
    resp = client.post(
        "/api/v1/documents/verify",
        files={"file": ("tampered_grade.pdf", tampered_pdf, "application/pdf")},
    )
    assert resp.status_code in {200, 201}
    data = resp.json()
    assert data["overall_status"] == "discrepancy_detected"
    assert data["signature_valid"] is True
    assert any(d["field"] == "grade_or_score" for d in data["discrepancies"])


def test_verify_rejects_invalid_signature_image(tmp_path: Path, monkeypatch) -> None:
    """QR with corrupted Ed25519 signature returns signature_invalid."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    monkeypatch.setattr(documents_api, "get_key_manager", lambda: km)
    client = TestClient(app)

    issued = _issue_sample(client, "CERT-2026-BADSIG01")
    env = json.loads(issued["qr_payload"])
    env["signature"] = "A" * 86 + "=="
    _, qr_b64, _ = generate_qr_code(
        SignedCertificateEnvelope.model_validate(env), output_dir=tmp_path / "qr"
    )
    resp = client.post(
        "/api/v1/documents/verify",
        files={"file": ("bad_sig.png", base64.b64decode(qr_b64), "image/png")},
    )
    assert resp.status_code in {200, 201}
    data = resp.json()
    assert data["overall_status"] == "signature_invalid"
    assert data["signature_check"]["status"] == "invalid"
    assert data["signature_valid"] is False
    assert data["signed_payload"] is None


def test_verify_rejects_unknown_key_id(tmp_path: Path, monkeypatch) -> None:
    """QR referencing an unknown key_id returns signature_invalid with unknown_key."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    monkeypatch.setattr(documents_api, "get_key_manager", lambda: km)
    client = TestClient(app)

    issued = _issue_sample(client, "CERT-2026-UNKKEY01")
    env = json.loads(issued["qr_payload"])
    env["key_id"] = "unknown-key-999"
    _, qr_b64, _ = generate_qr_code(
        SignedCertificateEnvelope.model_validate(env), output_dir=tmp_path / "qr"
    )
    resp = client.post(
        "/api/v1/documents/verify",
        files={"file": ("unk_key.png", base64.b64decode(qr_b64), "image/png")},
    )
    assert resp.status_code in {200, 201}
    data = resp.json()
    assert data["overall_status"] == "signature_invalid"
    assert data["signature_check"]["status"] == "unknown_key"
    assert data["signature_valid"] is False


def test_verify_handles_missing_qr_code(tmp_path: Path, monkeypatch) -> None:
    """Blank image without a QR code returns qr_unreadable and not_checked signature."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    monkeypatch.setattr(documents_api, "get_key_manager", lambda: km)
    client = TestClient(app)

    buf = io.BytesIO()
    Image.new("RGB", (400, 400), color=(255, 255, 255)).save(buf, format="PNG")
    resp = client.post(
        "/api/v1/documents/verify",
        files={"file": ("blank.png", buf.getvalue(), "image/png")},
    )
    assert resp.status_code in {200, 201}
    data = resp.json()
    assert data["overall_status"] == "qr_unreadable"
    assert data["qr_check"]["status"] in {"missing", "unreadable"}
    assert data["signature_check"]["status"] == "not_checked"
    assert data["signature_check"]["signature_valid"] is False


def test_verify_image_only_certificate_marks_ocr_not_run(
    tmp_path: Path, monkeypatch
) -> None:
    """Image-only certificate verifies QR+signature and reports ocr_status=NOT_RUN."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    monkeypatch.setattr(documents_api, "get_key_manager", lambda: km)
    client = TestClient(app)

    issued = _issue_sample(client, "CERT-2026-IMG01")
    qr_bytes = base64.b64decode(issued["qr_image_base64"])
    resp = client.post(
        "/api/v1/documents/verify",
        files={"file": ("cert_qr.png", qr_bytes, "image/png")},
    )
    assert resp.status_code in {200, 201}
    data = resp.json()
    assert data["overall_status"] == "verified"
    assert data["signature_valid"] is True
    assert data["field_comparisons"] == []
    assert data["forensic_report"]["ocr_status"] in {"NOT_RUN", "UNAVAILABLE", "FAILED"}
    assert "field_comparison" not in data["forensic_report"]["checks_performed"]


def test_verify_image_only_pdf_without_ocr_dep(
    tmp_path: Path, monkeypatch
) -> None:
    """Image-only PDF (no text layer) does not fabricate OCR/field comparison when OCR is unavailable."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    monkeypatch.setattr(documents_api, "get_key_manager", lambda: km)
    client = TestClient(app)

    issued = _issue_sample(client, "CERT-2026-IMGPDF01")
    qr_bytes = base64.b64decode(issued["qr_image_base64"])

    img_pdf = fitz.open()
    page = img_pdf.new_page(width=600, height=600)
    page.insert_image(fitz.Rect(100, 100, 500, 500), stream=qr_bytes)
    img_pdf_bytes = img_pdf.tobytes()
    img_pdf.close()

    resp = client.post(
        "/api/v1/documents/verify",
        files={"file": ("image_only.pdf", img_pdf_bytes, "application/pdf")},
    )
    assert resp.status_code in {200, 201}
    data = resp.json()
    assert data["overall_status"] == "verified"
    assert data["signature_valid"] is True
    assert data["forensic_report"]["ocr_status"] in {"UNAVAILABLE", "FAILED"}
    assert "ocr_extraction" not in data["forensic_report"]["checks_performed"]


def test_verify_handles_ocr_processing_failure(
    tmp_path: Path, monkeypatch
) -> None:
    """When OCR extraction raises an error, ocr_status=FAILED and check is not marked passed."""
    km = KeyManager(keys_dir=tmp_path / "keys")
    monkeypatch.setattr(documents_api, "get_key_manager", lambda: km)
    monkeypatch.setattr(
        documents_api,
        "_run_yakub_text_extraction",
        lambda **_kwargs: (None, "FAILED", []),
    )
    client = TestClient(app)

    issued = _issue_sample(client, "CERT-2026-OCRFAIL01")
    resp = client.post(
        "/api/v1/documents/verify",
        files={
            "file": (
                "cert.pdf",
                base64.b64decode(issued["pdf_base64"]),
                "application/pdf",
            )
        },
    )
    assert resp.status_code in {200, 201}
    data = resp.json()
    assert data["signature_valid"] is True
    assert data["forensic_report"]["ocr_status"] == "FAILED"
    assert "ocr_extraction" not in data["forensic_report"]["checks_performed"]
    assert "field_comparison" not in data["forensic_report"]["checks_performed"]
