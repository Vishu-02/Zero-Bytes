"""Phase 8 end-to-end system integration tests (issuance, Ed25519 crypto, forensics, and API)."""

from __future__ import annotations

import base64
import io
import json
from pathlib import Path
from typing import Any

import barcode
import pymupdf
import pytest
import pytesseract
import qrcode
from barcode.writer import ImageWriter
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.auth.dependencies import get_current_user
from app.main import create_app
from app.schemas.auth import AuthUserProfile, UserRole


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("SQLITE_DB_PATH", str(tmp_path / "data" / "phase8.db"))
    monkeypatch.setenv("UPLOAD_STORAGE_DIR", str(tmp_path / "uploads"))
    monkeypatch.setenv("ED25519_PRIVATE_KEY_PATH", str(tmp_path / "keys" / "priv.pem"))
    monkeypatch.setenv("ED25519_PUBLIC_KEYS_DIR", str(tmp_path / "keys" / "public"))
    app = create_app()
    role_holder = {"role": UserRole.ISSUER}

    def _override_user() -> AuthUserProfile:
        return AuthUserProfile(
            id="phase8-test-user",
            email="phase8@docuproof.test",
            full_name="Phase 8 Test User",
            role=role_holder["role"],
            institution_id="demo-university",
        )

    app.dependency_overrides[get_current_user] = _override_user
    test_client = TestClient(app)

    # Switch role automatically based on endpoint so existing Phase 8 E2E tests exercise both flows
    orig_post = test_client.post

    def _role_aware_post(url: str, *args: Any, **kwargs: Any) -> Any:
        role_holder["role"] = (
            UserRole.VERIFIER if url.startswith("/api/v1/documents/verify") else UserRole.ISSUER
        )
        return orig_post(url, *args, **kwargs)

    test_client.post = _role_aware_post  # type: ignore[method-assign]
    return test_client


def _issue_sample(client: TestClient, *, cert_id: str | None = None) -> tuple[dict[str, Any], bytes]:
    payload = {
        "recipient_name": "Aarav Sharma",
        "student_id": "STU-2026-1042",
        "institution_name": "Zero-Bytes Institute of Technology",
        "program_name": "B.Tech Computer Science",
        "degree_or_credential": "Bachelor of Technology",
        "grade_or_score": "9.14 CGPA",
        "issue_date": "2026-05-15",
    }
    if cert_id:
        payload["certificate_id"] = cert_id
    resp = client.post("/api/v1/documents/issue", json=payload)
    assert resp.status_code == 201
    body = resp.json()
    pdf_bytes = base64.b64decode(body["pdf_base64"])
    return body, pdf_bytes


def _upload_doc(client: TestClient, name: str, data: bytes, mime: str) -> str:
    resp = client.post("/api/v1/documents/upload", files={"file": (name, data, mime)})
    assert resp.status_code == 201
    return resp.json()["document_id"]


def _make_qr_png(content: str) -> bytes:
    qr = qrcode.QRCode(version=None, box_size=6, border=4)
    qr.add_data(content)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white").convert("RGB")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_barcode_png(payload: str) -> bytes:
    cls = barcode.get_barcode_class("code128")
    bc = cls(payload, writer=ImageWriter())
    buf = io.BytesIO()
    bc.write(buf, options={"write_text": False, "quiet_zone": 6.0, "module_height": 18.0})
    buf.seek(0)
    bc_img = Image.open(buf).convert("RGB")
    canvas = Image.new("RGB", (700, 320), color=(255, 255, 255))
    canvas.paste(bc_img, (60, 80))
    out = io.BytesIO()
    canvas.save(out, format="PNG")
    return out.getvalue()


def test_health_endpoint_matches_frontend_contract(client: TestClient) -> None:
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["checks"]["signing_key_loaded"] is True
    assert body["checks"]["active_key_id"] == "issuer-ed25519-2026-v1"


def test_e2e_genuine_issued_and_reuploaded_certificate(client: TestClient) -> None:
    issued, pdf_bytes = _issue_sample(client, cert_id="CERT-2026-E2E1")
    assert issued["algorithm"] == "Ed25519"
    assert issued["pdf_filename"] == "CERT-2026-E2E1.pdf"

    # First verification
    v1 = client.post(
        "/api/v1/documents/verify",
        files={"file": ("CERT-2026-E2E1.pdf", pdf_bytes, "application/pdf")},
    )
    assert v1.status_code == 200
    b1 = v1.json()
    assert b1["overall_status"] == "verified"
    assert b1["qr_check"]["status"] == "decoded"
    assert b1["signature_check"]["signature_valid"] is True
    assert b1["signed_payload"]["certificate_id"] == "CERT-2026-E2E1"
    assert b1["combined_forensics"]["analysis_status"] == "VERIFIED MATCH"
    assert b1["combined_forensics"]["risk_assessment"]["risk_score"] == 0

    # Identical certificate uploaded again
    v2 = client.post(
        "/api/v1/documents/verify",
        files={"file": ("reupload.pdf", pdf_bytes, "application/pdf")},
    )
    assert v2.status_code == 200
    assert v2.json()["overall_status"] == "verified"
    assert v2.json()["combined_forensics"]["risk_assessment"]["risk_score"] == 0


def test_e2e_tampered_name_and_date_on_issued_pdf(client: TestClient) -> None:
    _issued, orig_pdf = _issue_sample(client, cert_id="CERT-2026-E2E2")

    # Tamper visible recipient name & issue date while keeping original signed QR intact
    doc = pymupdf.open(stream=orig_pdf, filetype="pdf")
    try:
        page = doc[0]
        for target, replacement in [
            ("Aarav Sharma", "Rohan Verma"),
            ("2026-05-15", "2026-11-30"),
        ]:
            rects = page.search_for(target)
            for r in rects:
                page.add_redact_annot(r, fill=(1, 1, 1))
            page.apply_redactions()
            if rects:
                page.insert_text((rects[0].x0, rects[0].y1 - 2), replacement, fontsize=12)
        tampered_pdf = doc.tobytes()
    finally:
        doc.close()

    resp = client.post(
        "/api/v1/documents/verify",
        files={"file": ("tampered.pdf", tampered_pdf, "application/pdf")},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["signature_check"]["signature_valid"] is True
    assert body["overall_status"] == "discrepancy_detected"
    disc_fields = {d["field"] for d in body["discrepancies"]}
    assert "recipient_name" in disc_fields
    assert "issue_date" in disc_fields
    assert body["combined_forensics"]["analysis_status"] == "SUSPICIOUS ANOMALIES"


def test_e2e_invalid_signature_and_unknown_key(client: TestClient) -> None:
    issued, orig_pdf = _issue_sample(client, cert_id="CERT-2026-SIG1")
    forged_payload = dict(issued["canonical_payload"])
    forged_payload["recipient_name"] = "Fake Recipient"

    # 1. Invalid signature (payload altered without valid private key)
    bad_env = json.dumps(
        {"payload": forged_payload, "algorithm": "Ed25519", "signature": issued["signature"]}
    )
    bad_pdf_doc = pymupdf.open()
    try:
        p = bad_pdf_doc.new_page()
        p.insert_text((72, 100), "Recipient Name: Fake Recipient", fontsize=12)
        p.insert_image(pymupdf.Rect(355, 520, 525, 690), stream=_make_qr_png(bad_env))
        bad_pdf = bad_pdf_doc.tobytes()
    finally:
        bad_pdf_doc.close()

    r_bad = client.post(
        "/api/v1/documents/verify",
        files={"file": ("bad_sig.pdf", bad_pdf, "application/pdf")},
    ).json()
    assert r_bad["overall_status"] == "signature_invalid"
    assert r_bad["signature_check"]["signature_valid"] is False
    assert r_bad["signed_payload"] is None

    # 2. Unknown key_id
    unk_payload = dict(issued["canonical_payload"])
    unk_payload["key_id"] = "unknown-issuer-key-999"
    unk_env = json.dumps(
        {"payload": unk_payload, "algorithm": "Ed25519", "signature": issued["signature"]}
    )
    unk_doc = pymupdf.open()
    try:
        p = unk_doc.new_page()
        p.insert_image(pymupdf.Rect(355, 520, 525, 690), stream=_make_qr_png(unk_env))
        unk_pdf = unk_doc.tobytes()
    finally:
        unk_doc.close()

    r_unk = client.post(
        "/api/v1/documents/verify",
        files={"file": ("unk_key.pdf", unk_pdf, "application/pdf")},
    ).json()
    assert r_unk["overall_status"] == "signature_invalid"
    assert r_unk["signature_check"]["status"] == "unknown_key"


def test_e2e_forensics_space_font_metadata_structure_barcode_image_and_missing_ref(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # One-space modification
    t1 = _upload_doc(client, "t1.txt", b"Recipient: Aarav Sharma", "text/plain")
    t2 = _upload_doc(client, "t2.txt", b"Recipient:  Aarav Sharma", "text/plain")
    space_res = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": t2, "reference_document_id": t1},
    ).json()
    assert space_res["analysis_status"] == "DIFFERENCES DETECTED"

    # Metadata-only & font & structural PDF modifications against issued certificate
    _issued, orig_pdf = _issue_sample(client, cert_id="CERT-2026-STRUCT")
    ref_doc_id = _upload_doc(client, "ref.pdf", orig_pdf, "application/pdf")

    d_meta = pymupdf.open(stream=orig_pdf, filetype="pdf")
    d_meta.set_metadata({"title": "Modified Title", "author": "Unknown"})
    meta_id = _upload_doc(client, "meta.pdf", d_meta.tobytes(), "application/pdf")
    d_meta.close()
    meta_res = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": meta_id, "reference_document_id": ref_doc_id, "dpi": 120},
    ).json()
    assert any(f["category"] == "pdf_metadata" for f in meta_res["findings"])

    d_struct = pymupdf.open(stream=orig_pdf, filetype="pdf")
    p2 = d_struct.new_page()
    p2.insert_text((72, 100), "Injected Page", fontname="tiro", fontsize=12)
    struct_id = _upload_doc(client, "struct.pdf", d_struct.tobytes(), "application/pdf")
    d_struct.close()
    struct_res = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": struct_id, "reference_document_id": ref_doc_id, "dpi": 120},
    ).json()
    assert any(f["category"] == "pdf_structure" for f in struct_res["findings"])

    # Missing trusted reference
    miss_res = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": ref_doc_id, "reference_document_id": "doc_unknown_ref"},
    ).json()
    assert miss_res["analysis_status"] == "REFERENCE UNAVAILABLE"

    # Barcode + modified image region + OCR unavailable
    monkeypatch.setattr(
        pytesseract,
        "image_to_data",
        lambda *_a, **_kw: (_ for _ in ()).throw(pytesseract.TesseractNotFoundError()),
    )
    bc1 = _upload_doc(client, "bc1.png", _make_barcode_png("CERT1001"), "image/png")
    bc2 = _upload_doc(client, "bc2.png", _make_barcode_png("CERT9999"), "image/png")
    bc_res = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": bc2, "reference_document_id": bc1},
    ).json()
    assert any(f["category"] == "code_change" for f in bc_res["findings"])
    assert any(f["category"] == "visual_tampering" for f in bc_res["findings"])

    # Identical image with OCR unavailable -> ANALYSIS INCOMPLETE
    inc_res = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": bc1, "reference_document_id": bc1},
    ).json()
    assert inc_res["analysis_status"] == "ANALYSIS INCOMPLETE"


def test_e2e_unsupported_file_format_rejected_on_verify(client: TestClient) -> None:
    exe_resp = client.post(
        "/api/v1/documents/verify",
        files={"file": ("bad.exe", b"MZ\x90\x00", "application/octet-stream")},
    )
    assert exe_resp.status_code == 400
    assert exe_resp.json()["error"]["code"] == "INVALID_FILE_TYPE"

    txt_resp = client.post(
        "/api/v1/documents/verify",
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )
    assert txt_resp.status_code == 400
    assert txt_resp.json()["error"]["code"] == "INVALID_FILE_TYPE"
