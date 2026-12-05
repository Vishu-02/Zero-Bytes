"""Unit and API integration tests for Phase 7 central combined forensic engine."""

from __future__ import annotations

import io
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

from app.main import create_app


def _make_qr_bytes(payload: str) -> bytes:
    qr = qrcode.QRCode(version=2, box_size=6, border=4)
    qr.add_data(payload)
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


def _make_cert_pdf(
    *,
    recipient: str = "Aarav Sharma",
    issue_date: str = "2026-05-15",
    qr_payload: str | None = "CERT-2026-0001",
    fontname: str = "helv",
    author: str = "ZeroBytes",
    extra_page: bool = False,
) -> bytes:
    doc = pymupdf.open()
    try:
        doc.set_metadata({"title": "Certificate", "author": author})
        page = doc.new_page(width=595, height=842)
        text = (
            "Certificate ID: CERT-2026-0001\n"
            f"Recipient Name: {recipient}\n"
            "Event Name: ZeroBytes Summit\n"
            "Issuing Organization: ZeroBytes Academy\n"
            f"Issue Date: {issue_date}\n"
        )
        page.insert_text((72, 100), text, fontname=fontname, fontsize=13)
        if qr_payload is not None:
            page.insert_image(pymupdf.Rect(72, 260, 232, 420), stream=_make_qr_bytes(qr_payload))
        if extra_page:
            p2 = doc.new_page(width=595, height=842)
            p2.insert_text((72, 100), "Additional Page", fontname=fontname, fontsize=12)
        return doc.tobytes()
    finally:
        doc.close()


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("SQLITE_DB_PATH", str(tmp_path / "data" / "phase7.db"))
    monkeypatch.setenv("UPLOAD_STORAGE_DIR", str(tmp_path / "uploads"))
    return TestClient(create_app())


def _upload(client: TestClient, name: str, data: bytes, mime: str) -> str:
    resp = client.post(
        "/api/v1/documents/upload",
        files={"file": (name, data, mime)},
    )
    assert resp.status_code == 201
    return resp.json()["document_id"]


def test_identical_certificates_verified_match(client: TestClient) -> None:
    pdf = _make_cert_pdf()
    ref_id = _upload(client, "ref.pdf", pdf, "application/pdf")
    sub_id = _upload(client, "sub.pdf", pdf, "application/pdf")

    resp = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": sub_id, "reference_document_id": ref_id, "dpi": 150},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["analysis_status"] == "VERIFIED MATCH"
    assert body["risk_assessment"]["risk_score"] == 0
    assert body["risk_assessment"]["risk_classification"] == "LOW"
    assert body["findings"] == []


def test_one_char_and_one_space_txt_modifications(client: TestClient) -> None:
    ref_id = _upload(client, "ref.txt", b"Recipient: Aarav Sharma", "text/plain")
    space_id = _upload(client, "space.txt", b"Recipient:  Aarav Sharma", "text/plain")
    char_id = _upload(client, "char.txt", b"Recipient: Aarav Sharmb", "text/plain")

    space_body = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": space_id, "reference_document_id": ref_id},
    ).json()
    assert space_body["analysis_status"] == "DIFFERENCES DETECTED"
    assert space_body["risk_assessment"]["risk_classification"] == "LOW"
    assert any(f["category"] == "whitespace_or_punctuation" for f in space_body["findings"])

    char_body = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": char_id, "reference_document_id": ref_id},
    ).json()
    assert any(f["category"] == "certificate_field_change" for f in char_body["findings"])


def test_changed_name_and_changed_date(client: TestClient) -> None:
    ref_pdf = _make_cert_pdf(recipient="Aarav Sharma", issue_date="2026-05-15")
    name_pdf = _make_cert_pdf(recipient="Rohan Verma", issue_date="2026-05-15")
    date_pdf = _make_cert_pdf(recipient="Aarav Sharma", issue_date="2026-09-20")

    ref_id = _upload(client, "ref.pdf", ref_pdf, "application/pdf")
    name_id = _upload(client, "name.pdf", name_pdf, "application/pdf")
    date_id = _upload(client, "date.pdf", date_pdf, "application/pdf")

    name_body = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": name_id, "reference_document_id": ref_id, "dpi": 120},
    ).json()
    assert name_body["analysis_status"] == "SUSPICIOUS ANOMALIES"
    assert any(
        f["category"] == "certificate_field_change" and f["modified_value"] == "Rohan Verma"
        for f in name_body["findings"]
    )

    date_body = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": date_id, "reference_document_id": ref_id, "dpi": 120},
    ).json()
    assert date_body["analysis_status"] == "SUSPICIOUS ANOMALIES"
    assert any(
        f["category"] == "certificate_field_change" and f["modified_value"] == "2026-09-20"
        for f in date_body["findings"]
    )


def test_replaced_qr_code_and_modified_barcode(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # 1. Replaced QR code in PDF
    ref_pdf = _make_cert_pdf(qr_payload="CERT-ORIG-001")
    sub_pdf = _make_cert_pdf(qr_payload="CERT-TAMPERED-999")
    ref_id = _upload(client, "qr_ref.pdf", ref_pdf, "application/pdf")
    sub_id = _upload(client, "qr_sub.pdf", sub_pdf, "application/pdf")

    qr_body = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": sub_id, "reference_document_id": ref_id, "dpi": 150},
    ).json()
    assert qr_body["analysis_status"] == "SUSPICIOUS ANOMALIES"
    assert any(f["category"] == "code_change" for f in qr_body["findings"])

    # 2. Modified barcode in PNG (mock OCR cleanly)
    monkeypatch.setattr(
        pytesseract,
        "image_to_data",
        lambda *_a, **_kw: {
            "text": ["CERT"],
            "conf": ["95"],
            "block_num": [1],
            "par_num": [1],
            "line_num": [1],
            "left": [10],
            "top": [10],
            "width": [50],
            "height": [20],
        },
    )
    bc1_id = _upload(client, "bc1.png", _make_barcode_png("CERT1001"), "image/png")
    bc2_id = _upload(client, "bc2.png", _make_barcode_png("CERT9999"), "image/png")
    bc_body = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": bc2_id, "reference_document_id": bc1_id},
    ).json()
    assert bc_body["analysis_status"] == "SUSPICIOUS ANOMALIES"
    assert any(f["category"] == "code_change" for f in bc_body["findings"])


def test_changed_image_region_and_ocr_unavailable(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    img1 = Image.new("RGB", (320, 220), color=(250, 250, 250))
    ImageDraw.Draw(img1).text((30, 40), "CERTIFICATES", fill=(0, 0, 0))
    img2 = img1.copy()
    ImageDraw.Draw(img2).rectangle([120, 120, 210, 170], fill=(20, 20, 220))

    b1, b2 = io.BytesIO(), io.BytesIO()
    img1.save(b1, format="PNG")
    img2.save(b2, format="PNG")
    id1 = _upload(client, "i1.png", b1.getvalue(), "image/png")
    id2 = _upload(client, "i2.png", b2.getvalue(), "image/png")

    def _raise_missing(*_a: Any, **_kw: Any) -> None:
        raise pytesseract.TesseractNotFoundError()

    monkeypatch.setattr(pytesseract, "image_to_data", _raise_missing)

    # With changed visual region -> visual_tampering still detected even when OCR unavailable
    res_changed = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": id2, "reference_document_id": id1},
    ).json()
    assert any(f["category"] == "visual_tampering" for f in res_changed["findings"])
    assert any("OCR" in lim for lim in res_changed["limitations"])

    # Identical image with OCR unavailable -> ANALYSIS INCOMPLETE
    res_incomplete = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": id1, "reference_document_id": id1},
    ).json()
    assert res_incomplete["analysis_status"] == "ANALYSIS INCOMPLETE"


def test_changed_font_metadata_only_and_structural_modification(client: TestClient) -> None:
    ref_pdf = _make_cert_pdf(fontname="helv", author="Registrar")
    font_pdf = _make_cert_pdf(fontname="tiro", author="Registrar")
    meta_pdf = _make_cert_pdf(fontname="helv", author="ExternalUser")
    struct_pdf = _make_cert_pdf(fontname="helv", author="Registrar", extra_page=True)

    ref_id = _upload(client, "ref.pdf", ref_pdf, "application/pdf")
    font_id = _upload(client, "font.pdf", font_pdf, "application/pdf")
    meta_id = _upload(client, "meta.pdf", meta_pdf, "application/pdf")
    struct_id = _upload(client, "struct.pdf", struct_pdf, "application/pdf")

    meta_body = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": meta_id, "reference_document_id": ref_id, "dpi": 120},
    ).json()
    assert meta_body["analysis_status"] == "DIFFERENCES DETECTED"
    assert meta_body["risk_assessment"]["risk_classification"] == "LOW"
    assert any(f["category"] == "pdf_metadata" for f in meta_body["findings"])

    font_body = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": font_id, "reference_document_id": ref_id, "dpi": 120},
    ).json()
    assert any(f["category"] == "pdf_font" for f in font_body["findings"])

    struct_body = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": struct_id, "reference_document_id": ref_id, "dpi": 120},
    ).json()
    assert any(f["category"] == "pdf_structure" for f in struct_body["findings"])


def test_missing_trusted_reference_returns_reference_unavailable(client: TestClient) -> None:
    sub_id = _upload(client, "sub.pdf", _make_cert_pdf(), "application/pdf")

    body = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": sub_id, "reference_document_id": "doc_missing"},
    ).json()
    assert body["analysis_status"] == "REFERENCE UNAVAILABLE"
    assert len(body["limitations"]) >= 1


def test_multiple_simultaneous_modifications_high_or_critical_risk(client: TestClient) -> None:
    ref_pdf = _make_cert_pdf(
        recipient="Aarav Sharma",
        issue_date="2026-05-15",
        qr_payload="CERT-ORIG-1",
        fontname="helv",
        author="Registrar",
    )
    mod_pdf = _make_cert_pdf(
        recipient="Vikram Patel",
        issue_date="2026-11-30",
        qr_payload="CERT-FAKE-9",
        fontname="tiro",
        author="UnknownEditor",
        extra_page=True,
    )
    ref_id = _upload(client, "ref.pdf", ref_pdf, "application/pdf")
    mod_id = _upload(client, "mod.pdf", mod_pdf, "application/pdf")

    body = client.post(
        "/api/v1/forensics/analyze",
        json={"submitted_document_id": mod_id, "reference_document_id": ref_id, "dpi": 120},
    ).json()
    assert body["analysis_status"] == "SUSPICIOUS ANOMALIES"
    assert body["risk_assessment"]["risk_score"] >= 75
    assert body["risk_assessment"]["risk_classification"] == "CRITICAL"
    categories = {f["category"] for f in body["findings"]}
    assert {"certificate_field_change", "code_change", "pdf_font", "pdf_metadata", "pdf_structure"}.issubset(
        categories
    )
