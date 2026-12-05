"""Tests for remaining Phase 3 requirements: char-level diffing, PDF formatting, and image denoising/thresholding."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pymupdf
import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.document_processing.image_handler import prepare_image_for_ocr
from app.main import create_app


def _make_styled_pdf(
    text: str,
    *,
    fontname: str = "helv",
    fontsize: float = 12.0,
    color: tuple[float, float, float] = (0.0, 0.0, 0.0),
    point: tuple[float, float] = (72.0, 100.0),
) -> bytes:
    doc = pymupdf.open()
    try:
        page = doc.new_page(width=595, height=842)
        page.insert_text(point, text, fontname=fontname, fontsize=fontsize, color=color)
        return doc.tobytes()
    finally:
        doc.close()


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("SQLITE_DB_PATH", str(tmp_path / "data" / "phase3_rem.db"))
    monkeypatch.setenv("UPLOAD_STORAGE_DIR", str(tmp_path / "uploads"))
    return TestClient(create_app())


def _upload_txt(client: TestClient, name: str, content: str) -> str:
    resp = client.post(
        "/api/v1/documents/upload",
        files={"file": (name, content.encode("utf-8"), "text/plain")},
    )
    assert resp.status_code == 201
    return resp.json()["document_id"]


def _upload_pdf(client: TestClient, name: str, data: bytes) -> str:
    resp = client.post(
        "/api/v1/documents/upload",
        files={"file": (name, data, "application/pdf")},
    )
    assert resp.status_code == 201
    return resp.json()["document_id"]


def test_char_diff_one_added_space(client: TestClient) -> None:
    id1 = _upload_txt(client, "orig.txt", "Aarav Sharma")
    id2 = _upload_txt(client, "susp.txt", "Aarav  Sharma")
    body = client.post(
        "/api/v1/documents/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()

    assert body["has_exact_text_differences"] is True
    assert len(body["character_diffs"]) == 1
    diff = body["character_diffs"][0]
    assert diff["change_type"] == "insert"
    assert diff["category"] == "whitespace"
    assert diff["suspected_chars"] == " "
    assert diff["original_index"] == 5


def test_char_diff_one_deleted_space(client: TestClient) -> None:
    id1 = _upload_txt(client, "orig.txt", "Aarav Sharma")
    id2 = _upload_txt(client, "susp.txt", "AaravSharma")
    body = client.post(
        "/api/v1/documents/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()

    assert body["has_exact_text_differences"] is True
    diff = body["character_diffs"][0]
    assert diff["change_type"] == "delete"
    assert diff["category"] == "whitespace"
    assert diff["original_chars"] == " "
    assert diff["original_index"] == 5


def test_char_diff_one_replaced_character(client: TestClient) -> None:
    id1 = _upload_txt(client, "orig.txt", "Grade: 9.14")
    id2 = _upload_txt(client, "susp.txt", "Grade: 9.84")
    body = client.post(
        "/api/v1/documents/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()

    diff = body["character_diffs"][0]
    assert diff["change_type"] == "replace"
    assert diff["category"] == "character"
    assert diff["original_chars"] == "1"
    assert diff["suspected_chars"] == "8"
    assert diff["original_index"] == 9


def test_char_diff_one_added_punctuation_mark(client: TestClient) -> None:
    id1 = _upload_txt(client, "orig.txt", "Certificate Verified")
    id2 = _upload_txt(client, "susp.txt", "Certificate Verified!")
    body = client.post(
        "/api/v1/documents/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()

    diff = body["character_diffs"][0]
    assert diff["change_type"] == "insert"
    assert diff["category"] == "punctuation"
    assert diff["suspected_chars"] == "!"


def test_char_diff_one_deleted_character(client: TestClient) -> None:
    id1 = _upload_txt(client, "orig.txt", "CERT-2026")
    id2 = _upload_txt(client, "susp.txt", "CRT-2026")
    body = client.post(
        "/api/v1/documents/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()

    diff = body["character_diffs"][0]
    assert diff["change_type"] == "delete"
    assert diff["original_chars"] == "E"
    assert diff["original_index"] == 1


def test_char_diff_multiple_consecutive_spaces_and_tabs_newlines(client: TestClient) -> None:
    id1 = _upload_txt(client, "orig.txt", "Name: Aarav\nID: 1")
    id2 = _upload_txt(client, "susp.txt", "Name:   Aarav\t\nID: 1")
    body = client.post(
        "/api/v1/documents/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()

    categories = [d["category"] for d in body["character_diffs"]]
    assert "whitespace" in categories
    assert "tab" in categories
    assert any(d["suspected_chars"] == "  " for d in body["character_diffs"])


def test_pdf_changed_font_size(client: TestClient) -> None:
    pdf1 = _make_styled_pdf("Aarav Sharma", fontsize=12.0)
    pdf2 = _make_styled_pdf("Aarav Sharma", fontsize=18.0)
    id1 = _upload_pdf(client, "f1.pdf", pdf1)
    id2 = _upload_pdf(client, "f2.pdf", pdf2)

    body = client.post(
        "/api/v1/documents/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()

    assert body["has_formatting_differences"] is True
    fdiff = body["formatting_diffs"][0]
    assert "font_size" in fdiff["changed_attributes"]
    assert fdiff["original_style"]["font_size"] == 12.0
    assert fdiff["suspected_style"]["font_size"] == 18.0


def test_pdf_changed_font_color(client: TestClient) -> None:
    pdf1 = _make_styled_pdf("Aarav Sharma", color=(0.0, 0.0, 0.0))
    pdf2 = _make_styled_pdf("Aarav Sharma", color=(1.0, 0.0, 0.0))
    id1 = _upload_pdf(client, "c1.pdf", pdf1)
    id2 = _upload_pdf(client, "c2.pdf", pdf2)

    body = client.post(
        "/api/v1/documents/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()

    assert body["has_formatting_differences"] is True
    fdiff = body["formatting_diffs"][0]
    assert "font_color" in fdiff["changed_attributes"]
    assert fdiff["original_style"]["font_color"] == "#000000"
    assert fdiff["suspected_style"]["font_color"] == "#ff0000"


def test_pdf_changed_formatting_without_changed_text(client: TestClient) -> None:
    pdf1 = _make_styled_pdf("Certificate Verified", fontname="helv", fontsize=12.0, point=(72.0, 100.0))
    pdf2 = _make_styled_pdf("Certificate Verified", fontname="hebo", fontsize=12.0, point=(180.0, 220.0))
    id1 = _upload_pdf(client, "fmt1.pdf", pdf1)
    id2 = _upload_pdf(client, "fmt2.pdf", pdf2)

    body = client.post(
        "/api/v1/documents/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()

    assert body["overall_status"] == "identical"
    assert body["has_exact_text_differences"] is False
    assert body["has_formatting_differences"] is True
    attrs = body["formatting_diffs"][0]["changed_attributes"]
    assert "font_family" in attrs
    assert "is_bold" in attrs
    assert "coordinates" in attrs


@pytest.mark.parametrize("denoise", ["gaussian", "median", "bilateral"])
@pytest.mark.parametrize("threshold", ["otsu", "adaptive"])
def test_image_preprocessing_denoise_and_threshold(
    denoise: str,
    threshold: str,
) -> None:
    img = Image.new("RGB", (400, 200), color=(240, 240, 240))
    draw = ImageDraw.Draw(img)
    draw.text((20, 60), "TEST PREPROCESS", fill=(15, 15, 15))

    _rgb, ocr_arr, info = prepare_image_for_ocr(
        img,
        denoise_method=denoise,  # type: ignore[arg-type]
        threshold_method=threshold,  # type: ignore[arg-type]
    )
    assert ocr_arr.dtype == np.uint8
    assert ocr_arr.ndim == 2
    assert f"denoise_{denoise}" in info.preprocessing_applied
    assert f"threshold_{threshold}" in info.preprocessing_applied
    assert set(np.unique(ocr_arr)).issubset({0, 255})
