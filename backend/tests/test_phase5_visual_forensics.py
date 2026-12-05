"""Unit and API tests for Phase 5 image and visual forensics."""

from __future__ import annotations

import base64
import io
from pathlib import Path

import numpy as np
import pymupdf
import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.main import create_app


def _pil_to_png_bytes(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_base_image(size: tuple[int, int] = (400, 300)) -> Image.Image:
    img = Image.new("RGB", size, color=(250, 250, 250))
    draw = ImageDraw.Draw(img)
    draw.rectangle([20, 20, size[0] - 20, size[1] - 20], outline=(30, 30, 30), width=2)
    draw.text((40, 50), "Certificate ID: CERT-2026-0001", fill=(10, 10, 10))
    draw.text((40, 90), "Recipient: Aarav Sharma", fill=(10, 10, 10))
    return img


def _make_pdf_bytes(
    pages_specs: list[list[tuple[str, tuple[float, float], tuple[float, float, float]]]],
) -> bytes:
    doc = pymupdf.open()
    try:
        for items in pages_specs:
            page = doc.new_page(width=595, height=842)
            for text, pt, color in items:
                page.insert_text(pt, text, fontsize=13, color=color)
        return doc.tobytes()
    finally:
        doc.close()


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("SQLITE_DB_PATH", str(tmp_path / "data" / "phase5.db"))
    monkeypatch.setenv("UPLOAD_STORAGE_DIR", str(tmp_path / "uploads"))
    return TestClient(create_app())


def _upload(client: TestClient, filename: str, data: bytes, mime: str) -> str:
    resp = client.post(
        "/api/v1/documents/upload",
        files={"file": (filename, data, mime)},
    )
    assert resp.status_code == 201
    return resp.json()["document_id"]


def test_identical_images(client: TestClient) -> None:
    png_bytes = _pil_to_png_bytes(_make_base_image())
    id1 = _upload(client, "orig.png", png_bytes, "image/png")
    id2 = _upload(client, "copy.png", png_bytes, "image/png")

    resp = client.post(
        "/api/v1/documents/visual-forensics/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["overall_status"] == "visually_identical"
    assert body["pages_compared"] == 1
    assert body["findings"] == []
    assert body["page_artifacts"][0]["diff_heatmap_base64"] is not None
    decoded_png = base64.b64decode(body["page_artifacts"][0]["highlighted_image_base64"])
    assert decoded_png.startswith(b"\x89PNG\r\n\x1a\n")


def test_one_pixel_modification(client: TestClient) -> None:
    img1 = _make_base_image()
    img2 = img1.copy()
    img2.putpixel((200, 150), (255, 0, 0))

    id1 = _upload(client, "p1.png", _pil_to_png_bytes(img1), "image/png")
    id2 = _upload(client, "p2.png", _pil_to_png_bytes(img2), "image/png")

    body = client.post(
        "/api/v1/documents/visual-forensics/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()

    assert body["overall_status"] == "visual_anomalies_detected"
    assert any(f["changed_pixel_count"] == 1 for f in body["findings"])


def test_small_text_region_modification_on_image(client: TestClient) -> None:
    img1 = _make_base_image()
    img2 = img1.copy()
    draw = ImageDraw.Draw(img2)
    draw.rectangle([40, 88, 220, 108], fill=(250, 250, 250))
    draw.text((40, 90), "Recipient: Vikram Patel", fill=(10, 10, 10))

    id1 = _upload(client, "t1.png", _pil_to_png_bytes(img1), "image/png")
    id2 = _upload(client, "t2.png", _pil_to_png_bytes(img2), "image/png")

    body = client.post(
        "/api/v1/documents/visual-forensics/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()

    assert body["overall_status"] == "visual_anomalies_detected"
    assert any(f["difference_type"] == "small_region_edit" for f in body["findings"])


def test_pdf_changed_name_date_and_font_color(client: TestClient) -> None:
    orig_pdf = _make_pdf_bytes(
        [
            [
                ("Recipient Name: Aarav Sharma", (72, 100), (0, 0, 0)),
                ("Issue Date: 2026-05-15", (72, 140), (0, 0, 0)),
                ("Grade: 9.14 CGPA", (72, 180), (0, 0, 0)),
            ]
        ]
    )
    susp_pdf = _make_pdf_bytes(
        [
            [
                ("Recipient Name: Rohan Verma", (72, 100), (0, 0, 0)),
                ("Issue Date: 2026-09-20", (72, 140), (0, 0, 0)),
                ("Grade: 9.14 CGPA", (72, 180), (1, 0, 0)),
            ]
        ]
    )
    id1 = _upload(client, "orig.pdf", orig_pdf, "application/pdf")
    id2 = _upload(client, "susp.pdf", susp_pdf, "application/pdf")

    body = client.post(
        "/api/v1/documents/visual-forensics/compare",
        json={"original_document_id": id1, "suspected_document_id": id2, "dpi": 150},
    ).json()

    assert body["overall_status"] == "visual_anomalies_detected"
    types = {f["difference_type"] for f in body["findings"]}
    assert "visual_text_tampering" in types
    assert "font_color_or_alignment_inconsistency" in types


def test_copy_move_pasted_image_region(client: TestClient) -> None:
    rng = np.random.default_rng(42)
    base = np.full((320, 420, 3), 248, dtype=np.uint8)
    # Create a textured non-uniform seal/patch
    patch = rng.integers(20, 220, size=(48, 48, 3), dtype=np.uint8)
    base[40:88, 40:88] = patch

    orig_img = Image.fromarray(base)
    pasted = base.copy()
    pasted[200:248, 280:328] = patch  # Copy-move paste to another location
    susp_img = Image.fromarray(pasted)

    id1 = _upload(client, "cm_orig.png", _pil_to_png_bytes(orig_img), "image/png")
    id2 = _upload(client, "cm_susp.png", _pil_to_png_bytes(susp_img), "image/png")

    body = client.post(
        "/api/v1/documents/visual-forensics/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()

    assert body["overall_status"] == "visual_anomalies_detected"
    assert any(f["difference_type"] == "copy_move_suspect" for f in body["findings"])


def test_resized_or_recompressed_image_distinguished(client: TestClient) -> None:
    img1 = _make_base_image((400, 300))
    resized = img1.resize((360, 270), Image.Resampling.BILINEAR)
    buf = io.BytesIO()
    resized.save(buf, format="JPEG", quality=85)

    id1 = _upload(client, "orig.png", _pil_to_png_bytes(img1), "image/png")
    id2 = _upload(client, "resized.jpg", buf.getvalue(), "image/jpeg")

    body = client.post(
        "/api/v1/documents/visual-forensics/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()

    assert body["page_artifacts"][0]["was_resized_to_match"] is True
    assert any(f["difference_type"] == "compression_or_resize_noise" for f in body["findings"])
    assert body["overall_status"] == "harmless_compression_or_resize"


def test_multipage_pdf_visual_comparison(client: TestClient) -> None:
    orig_pdf = _make_pdf_bytes(
        [
            [("Page 1 Authentic", (72, 100), (0, 0, 0))],
            [("Page 2 Original Name: Aarav", (72, 100), (0, 0, 0))],
        ]
    )
    susp_pdf = _make_pdf_bytes(
        [
            [("Page 1 Authentic", (72, 100), (0, 0, 0))],
            [("Page 2 Modified Name: Vikram", (72, 100), (0, 0, 0))],
        ]
    )
    id1 = _upload(client, "m1.pdf", orig_pdf, "application/pdf")
    id2 = _upload(client, "m2.pdf", susp_pdf, "application/pdf")

    body = client.post(
        "/api/v1/documents/visual-forensics/compare",
        json={"original_document_id": id1, "suspected_document_id": id2, "dpi": 120},
    ).json()

    assert body["pages_compared"] == 2
    assert body["overall_status"] == "visual_anomalies_detected"
    assert any(f["page"] == 2 for f in body["findings"])
    assert all(f["page"] != 1 for f in body["findings"])
