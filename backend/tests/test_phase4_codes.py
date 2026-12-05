"""Unit and API tests for Phase 4 QR code and barcode detection and comparison."""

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


def _make_qr_pil(payload: str, box_size: int = 8) -> Image.Image:
    qr = qrcode.QRCode(
        version=2,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=box_size,
        border=4,
    )
    qr.add_data(payload)
    qr.make(fit=True)
    return qr.make_image(fill_color="black", back_color="white").convert("RGB")


def _make_barcode_pil(code_type: str, payload: str) -> Image.Image:
    cls = barcode.get_barcode_class(code_type)
    bc = cls(payload, writer=ImageWriter())
    buf = io.BytesIO()
    bc.write(buf, options={"write_text": False, "quiet_zone": 6.0, "module_height": 18.0})
    buf.seek(0)
    return Image.open(buf).convert("RGB")


def _pil_to_png_bytes(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_canvas_with_codes(
    items: list[tuple[Image.Image, tuple[int, int]]],
    size: tuple[int, int] = (900, 700),
) -> bytes:
    canvas = Image.new("RGB", size, color=(255, 255, 255))
    for code_img, pos in items:
        canvas.paste(code_img, pos)
    return _pil_to_png_bytes(canvas)


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("SQLITE_DB_PATH", str(tmp_path / "data" / "phase4.db"))
    monkeypatch.setenv("UPLOAD_STORAGE_DIR", str(tmp_path / "uploads"))
    return TestClient(create_app())


def _upload(client: TestClient, filename: str, data: bytes, mime: str) -> str:
    resp = client.post(
        "/api/v1/documents/upload",
        files={"file": (filename, data, mime)},
    )
    assert resp.status_code == 201
    return resp.json()["document_id"]


def test_valid_qr_code_and_no_ocr_dependency(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _fail_if_ocr_called(*_a: Any, **_kw: Any) -> None:
        raise AssertionError("OCR must not be invoked during QR/barcode detection")

    monkeypatch.setattr(pytesseract, "image_to_data", _fail_if_ocr_called)

    qr_bytes = _make_canvas_with_codes([(_make_qr_pil("https://docuproof.example/cert/CERT-001"), (80, 80))])
    doc_id = _upload(client, "qr_cert.png", qr_bytes, "image/png")

    resp = client.get(f"/api/v1/documents/{doc_id}/codes")
    assert resp.status_code == 200
    body = resp.json()
    assert body["total_codes_detected"] == 1
    assert body["qr_count"] == 1
    assert body["barcode_count"] == 0
    assert body["codes"][0]["code_kind"] == "qr_code"
    assert body["codes"][0]["payload"] == "https://docuproof.example/cert/CERT-001"
    assert body["codes"][0]["page"] == 1
    assert body["codes"][0]["readable"] is True


def test_multiple_qr_codes_on_single_page(client: TestClient) -> None:
    qr1 = _make_qr_pil("CERT-PART-1", box_size=6)
    qr2 = _make_qr_pil("CERT-PART-2", box_size=6)
    img_bytes = _make_canvas_with_codes([(qr1, (50, 100)), (qr2, (480, 100))], size=(950, 500))
    doc_id = _upload(client, "multi_qr.png", img_bytes, "image/png")

    resp = client.get(f"/api/v1/documents/{doc_id}/codes")
    assert resp.status_code == 200
    body = resp.json()
    assert body["qr_count"] == 2
    payloads = {c["payload"] for c in body["codes"]}
    assert payloads == {"CERT-PART-1", "CERT-PART-2"}


def test_modified_and_missing_qr_code_comparison(client: TestClient) -> None:
    orig_bytes = _make_canvas_with_codes([(_make_qr_pil("CERT-ORIG-123"), (100, 100))])
    mod_bytes = _make_canvas_with_codes([(_make_qr_pil("CERT-MOD-999"), (100, 100))])
    empty_bytes = _make_canvas_with_codes([])

    orig_id = _upload(client, "orig_qr.png", orig_bytes, "image/png")
    mod_id = _upload(client, "mod_qr.png", mod_bytes, "image/png")
    empty_id = _upload(client, "no_qr.png", empty_bytes, "image/png")

    mod_resp = client.post(
        "/api/v1/documents/codes/compare",
        json={"original_document_id": orig_id, "suspected_document_id": mod_id},
    )
    assert mod_resp.status_code == 200
    mod_body = mod_resp.json()
    assert mod_body["overall_status"] == "anomalies_detected"
    assert mod_body["differences"][0]["change_type"] == "replaced"
    assert mod_body["differences"][0]["original_code"]["payload"] == "CERT-ORIG-123"
    assert mod_body["differences"][0]["suspected_code"]["payload"] == "CERT-MOD-999"

    miss_resp = client.post(
        "/api/v1/documents/codes/compare",
        json={"original_document_id": orig_id, "suspected_document_id": empty_id},
    )
    assert miss_resp.status_code == 200
    miss_body = miss_resp.json()
    assert miss_body["overall_status"] == "anomalies_detected"
    assert miss_body["differences"][0]["change_type"] == "removed"


def test_valid_and_modified_barcode_code128(client: TestClient) -> None:
    bc1 = _make_barcode_pil("code128", "CERT20260001")
    bc2 = _make_barcode_pil("code128", "CERT20269999")
    img1 = _make_canvas_with_codes([(bc1, (80, 120))], size=(900, 500))
    img2 = _make_canvas_with_codes([(bc2, (80, 120))], size=(900, 500))

    id1 = _upload(client, "bc1.png", img1, "image/png")
    id2 = _upload(client, "bc2.png", img2, "image/png")

    scan1 = client.get(f"/api/v1/documents/{id1}/codes").json()
    assert scan1["barcode_count"] == 1
    assert scan1["codes"][0]["code_kind"] == "barcode"
    assert scan1["codes"][0]["payload"] == "CERT20260001"

    cmp_body = client.post(
        "/api/v1/documents/codes/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()
    assert cmp_body["overall_status"] == "anomalies_detected"
    assert cmp_body["differences"][0]["change_type"] == "replaced"
    assert cmp_body["differences"][0]["original_code"]["payload"] == "CERT20260001"
    assert cmp_body["differences"][0]["suspected_code"]["payload"] == "CERT20269999"


def test_multipage_digital_and_scanned_pdfs(client: TestClient) -> None:
    qr_p1 = _pil_to_png_bytes(_make_qr_pil("PAGE-1-DIGITAL-QR", box_size=6))
    qr_p2 = _pil_to_png_bytes(_make_qr_pil("PAGE-2-QR", box_size=6))

    # Digital multi-page PDF with selectable text + QR codes
    digital_doc = pymupdf.open()
    try:
        p1 = digital_doc.new_page(width=595, height=842)
        p1.insert_text((72, 80), "Digital Certificate Page 1", fontsize=14)
        p1.insert_image(pymupdf.Rect(72, 140, 272, 340), stream=qr_p1)

        p2 = digital_doc.new_page(width=595, height=842)
        p2.insert_text((72, 80), "Digital Certificate Page 2", fontsize=14)
        p2.insert_image(pymupdf.Rect(72, 140, 272, 340), stream=qr_p2)
        digital_bytes = digital_doc.tobytes()
    finally:
        digital_doc.close()

    dig_id = _upload(client, "digital_multi.pdf", digital_bytes, "application/pdf")
    dig_scan = client.get(f"/api/v1/documents/{dig_id}/codes").json()
    assert dig_scan["page_count"] == 2
    assert dig_scan["qr_count"] == 2
    assert {(c["page"], c["payload"]) for c in dig_scan["codes"]} == {
        (1, "PAGE-1-DIGITAL-QR"),
        (2, "PAGE-2-QR"),
    }

    # Scanned image-only PDF (no selectable text) with QR code
    scanned_page_bytes = _make_canvas_with_codes([(_make_qr_pil("SCANNED-PDF-QR", box_size=8), (120, 120))])
    scanned_doc = pymupdf.open()
    try:
        sp = scanned_doc.new_page(width=900, height=700)
        sp.insert_image(pymupdf.Rect(0, 0, 900, 700), stream=scanned_page_bytes)
        scanned_bytes = scanned_doc.tobytes()
    finally:
        scanned_doc.close()

    scan_id = _upload(client, "scanned.pdf", scanned_bytes, "application/pdf")
    scan_res = client.get(f"/api/v1/documents/{scan_id}/codes").json()
    assert scan_res["qr_count"] == 1
    assert scan_res["codes"][0]["payload"] == "SCANNED-PDF-QR"


def test_damaged_qr_code_handled_without_crashing(client: TestClient) -> None:
    # Draw finder patterns intact but corrupt data area heavily
    qr_img = _make_qr_pil("DAMAGED-PAYLOAD-TEST-123456", box_size=8)
    draw = ImageDraw.Draw(qr_img)
    w, h = qr_img.size
    draw.rectangle([int(w * 0.28), int(h * 0.28), int(w * 0.9), int(h * 0.9)], fill=(255, 255, 255))
    img_bytes = _make_canvas_with_codes([(qr_img, (100, 100))])

    doc_id = _upload(client, "damaged_qr.png", img_bytes, "image/png")
    resp = client.get(f"/api/v1/documents/{doc_id}/codes")
    assert resp.status_code == 200
