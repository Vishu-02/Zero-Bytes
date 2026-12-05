"""Unit and API tests for Phase 3 text extraction, normalization, and comparison."""

from __future__ import annotations

import io
from pathlib import Path
from typing import Any

import pymupdf
import pytest
import pytesseract
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.main import create_app
from app.services.field_extractor_service import UNKNOWN_VALUE, extract_certificate_fields
from app.services.text_normalization_service import normalize_text


def _make_pdf_bytes(pages_text: list[str]) -> bytes:
    doc = pymupdf.open()
    try:
        for text in pages_text:
            page = doc.new_page(width=595, height=842)
            page.insert_text((72, 100), text, fontsize=12)
        return doc.tobytes()
    finally:
        doc.close()


def _make_scanned_pdf_bytes() -> bytes:
    img = Image.new("RGB", (600, 400), color=(250, 250, 250))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    doc = pymupdf.open()
    try:
        page = doc.new_page(width=600, height=400)
        page.insert_image(pymupdf.Rect(0, 0, 600, 400), stream=buf.getvalue())
        return doc.tobytes()
    finally:
        doc.close()


def _make_png_bytes() -> bytes:
    img = Image.new("RGB", (600, 300), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((40, 40), "SYNTHETIC CERT", fill=(0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("SQLITE_DB_PATH", str(tmp_path / "data" / "phase3.db"))
    monkeypatch.setenv("UPLOAD_STORAGE_DIR", str(tmp_path / "uploads"))
    return TestClient(create_app())


def _upload(client: TestClient, filename: str, data: bytes, mime: str) -> str:
    resp = client.post(
        "/api/v1/documents/upload",
        files={"file": (filename, data, mime)},
    )
    assert resp.status_code == 201
    return resp.json()["document_id"]


def test_pdf_text_extraction_and_blocks(client: TestClient) -> None:
    pdf_bytes = _make_pdf_bytes(
        [
            "Certificate ID: CERT-2026-0001\nRecipient Name: Aarav Sharma",
            "Event Name: ZeroBytes Hackathon\nIssue Date: 2026-05-15",
        ]
    )
    doc_id = _upload(client, "cert.pdf", pdf_bytes, "application/pdf")

    resp = client.get(f"/api/v1/documents/{doc_id}/extract")
    assert resp.status_code == 200
    body = resp.json()
    assert body["document_id"] == doc_id
    assert body["extraction_method"] == "pymupdf"
    assert body["has_extractable_text"] is True
    assert body["page_count"] == 2
    assert "Aarav Sharma" in body["original_text"]
    assert "aarav sharma" in body["normalized_text"]
    assert len(body["pages"]) == 2
    assert body["pages"][0]["blocks"][0]["bounding_box"]["page"] == 1


def test_scanned_pdf_without_extractable_text_and_no_ocr(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _raise_missing(*_args: Any, **_kwargs: Any) -> dict[str, list[Any]]:
        raise pytesseract.TesseractNotFoundError()

    monkeypatch.setattr(pytesseract, "image_to_data", _raise_missing)
    doc_id = _upload(client, "scanned.pdf", _make_scanned_pdf_bytes(), "application/pdf")

    resp = client.get(f"/api/v1/documents/{doc_id}/extract")
    assert resp.status_code == 200
    body = resp.json()
    assert body["has_extractable_text"] is False
    assert body["original_text"] == ""
    assert len(body["warnings"]) >= 1


def test_txt_extraction_preserves_structure(client: TestClient) -> None:
    raw = "Recipient Name: Priya Nair\n\nEvent Name: Cloud Security Summit\nIssue Date: 2026-06-01\n"
    doc_id = _upload(client, "cert.txt", raw.encode("utf-8"), "text/plain")

    resp = client.get(f"/api/v1/documents/{doc_id}/extract")
    assert resp.status_code == 200
    body = resp.json()
    assert body["extraction_method"] == "plain_text"
    assert body["has_extractable_text"] is True
    assert "\n\n" in body["original_text"]
    assert body["pages"][0]["blocks"][0]["source"] == "txt"


def test_image_ocr_extraction_with_bboxes_and_confidence(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake_ocr_dict = {
        "text": ["", "Recipient:", "Rohan", "Verma", "Date:", "2026-05-15"],
        "conf": ["-1", "95", "92", "90", "94", "96"],
        "block_num": [0, 1, 1, 1, 2, 2],
        "par_num": [0, 1, 1, 1, 1, 1],
        "line_num": [0, 1, 1, 1, 1, 1],
        "left": [0, 50, 180, 260, 50, 120],
        "top": [0, 40, 40, 40, 100, 100],
        "width": [0, 110, 70, 80, 60, 120],
        "height": [0, 25, 25, 25, 25, 25],
    }
    monkeypatch.setattr(pytesseract, "image_to_data", lambda *_a, **_kw: fake_ocr_dict)

    doc_id = _upload(client, "cert_scan.png", _make_png_bytes(), "image/png")
    resp = client.get(f"/api/v1/documents/{doc_id}/extract")
    assert resp.status_code == 200
    body = resp.json()
    assert body["extraction_method"] == "tesseract_ocr"
    assert body["has_extractable_text"] is True
    assert "Recipient: Rohan Verma" in body["original_text"]
    assert body["average_ocr_confidence"] is not None
    assert body["average_ocr_confidence"] > 0.90
    assert body["pages"][0]["blocks"][0]["bounding_box"] is not None


def test_ocr_extraction_failures_handled_cleanly(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    doc_id = _upload(client, "scan.png", _make_png_bytes(), "image/png")

    def _raise_missing(*_a: Any, **_kw: Any) -> dict[str, list[Any]]:
        raise pytesseract.TesseractNotFoundError()

    monkeypatch.setattr(pytesseract, "image_to_data", _raise_missing)
    missing_resp = client.get(f"/api/v1/documents/{doc_id}/extract")
    assert missing_resp.status_code == 422
    assert missing_resp.json()["error"]["code"] == "OCR_UNAVAILABLE"

    def _raise_timeout(*_a: Any, **_kw: Any) -> dict[str, list[Any]]:
        raise RuntimeError("Tesseract process timeout")

    monkeypatch.setattr(pytesseract, "image_to_data", _raise_timeout)
    timeout_resp = client.get(f"/api/v1/documents/{doc_id}/extract")
    assert timeout_resp.status_code == 504
    assert timeout_resp.json()["error"]["code"] == "OCR_TIMEOUT"


def test_text_normalization_preserves_entities() -> None:
    original = "  Recipient:   Aarav\u2019s   Sharma \r\n\r\n  Issue Date:\t2026\u201305\u201315  "
    normalized = normalize_text(original)
    assert original.startswith("  Recipient")
    assert "aarav's sharma" in normalized
    assert "2026-05-15" in normalized


def test_compare_identical_and_different_layout_documents(client: TestClient) -> None:
    orig_txt = (
        "Certificate ID: CERT-2026-1001\n"
        "Recipient Name: Aarav Sharma\n"
        "Event Name: AI Security Workshop\n"
        "Issuing Organization: ZeroBytes Institute\n"
        "Issue Date: 2026-05-15\n"
    )
    layout_diff_txt = (
        "  CERTIFICATE ID:   CERT-2026-1001  \n\n"
        "recipient name:  aarav sharma\n"
        "Event Name:   AI Security Workshop\n"
        "Issuing Organization: ZeroBytes Institute\n"
        "Issue Date: 2026-05-15\n"
    )
    id1 = _upload(client, "orig.txt", orig_txt.encode("utf-8"), "text/plain")
    id2 = _upload(client, "same_content_diff_layout.txt", layout_diff_txt.encode("utf-8"), "text/plain")

    resp = client.post(
        "/api/v1/documents/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["overall_status"] == "identical"
    assert body["similarity_ratio"] == 1.0
    assert body["changed_fields"] == []


def test_compare_added_removed_replaced_and_field_changes(client: TestClient) -> None:
    orig_pdf = _make_pdf_bytes(
        [
            "Certificate ID: CERT-2026-0001\n"
            "Recipient Name: Aarav Sharma\n"
            "Event Name: National Robotics Challenge\n"
            "Issuing Organization: ZeroBytes Academy\n"
            "Issue Date: 2026-05-15\n"
            "Achievement: Second Place\n"
            "Verified by Registrar"
        ]
    )
    susp_pdf = _make_pdf_bytes(
        [
            "Certificate ID: CERT-2026-0001\n"
            "Recipient Name: Vikram Patel\n"
            "Event Name: National Robotics Challenge\n"
            "Issuing Organization: ZeroBytes Academy\n"
            "Issue Date: 2026-08-20\n"
            "Achievement: First Place\n"
            "Honors Addendum"
        ]
    )
    orig_id = _upload(client, "orig.pdf", orig_pdf, "application/pdf")
    susp_id = _upload(client, "susp.pdf", susp_pdf, "application/pdf")

    resp = client.post(
        "/api/v1/documents/compare",
        json={"original_document_id": orig_id, "suspected_document_id": susp_id},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["overall_status"] == "differences_detected"
    assert len(body["replaced_text"]) >= 1

    changed_map = {item["field"]: item for item in body["changed_fields"]}
    assert changed_map["recipient_name"]["original_value"] == "Aarav Sharma"
    assert changed_map["recipient_name"]["suspected_value"] == "Vikram Patel"
    assert changed_map["issue_date"]["original_value"] == "2026-05-15"
    assert changed_map["issue_date"]["suspected_value"] == "2026-08-20"
    assert changed_map["achievement_details"]["original_value"] == "Second Place"
    assert changed_map["achievement_details"]["suspected_value"] == "First Place"


def test_compare_added_and_removed_lines_explicitly(client: TestClient) -> None:
    orig_txt = "Line A\nLine B\nLine C\n"
    susp_txt = "Line A\nLine C\nLine D\n"
    id1 = _upload(client, "a.txt", orig_txt.encode("utf-8"), "text/plain")
    id2 = _upload(client, "b.txt", susp_txt.encode("utf-8"), "text/plain")

    resp = client.post(
        "/api/v1/documents/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert any(seg["original_text"] == "line b" for seg in body["removed_text"])
    assert any(seg["suspected_text"] == "line d" for seg in body["added_text"])


def test_unknown_fields_not_invented() -> None:
    fields = extract_certificate_fields("This document has no structured certificate labels.")
    assert all(val == UNKNOWN_VALUE for val in fields.values())


def test_compare_missing_document_id_returns_404(client: TestClient) -> None:
    id1 = _upload(client, "one.txt", b"hello", "text/plain")
    resp = client.post(
        "/api/v1/documents/compare",
        json={"original_document_id": id1, "suspected_document_id": "doc_nonexistent"},
    )
    assert resp.status_code == 404
    assert resp.json()["error"]["code"] == "DOCUMENT_NOT_FOUND"
