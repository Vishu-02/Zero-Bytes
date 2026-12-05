"""Tests for POST /api/v1/documents/verify (PDF & image QR + Ed25519 verification)."""

import base64
from pathlib import Path

from fastapi.testclient import TestClient

from app.api.v1 import documents as documents_api
from app.crypto.key_manager import KeyManager
from app.main import app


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
    assert issue_resp.status_code == 200
    pdf_bytes = base64.b64decode(issue_resp.json()["pdf_base64"])

    verify_resp = client.post(
        "/api/v1/documents/verify",
        files={"file": ("cert.pdf", pdf_bytes, "application/pdf")},
    )
    assert verify_resp.status_code == 200
    data = verify_resp.json()
    assert data["signature_valid"] is True
    assert data["document_id"] == "CERT-2026-VER01"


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
