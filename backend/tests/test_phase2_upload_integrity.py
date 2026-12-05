"""Unit and API integration tests for Phase 2 document upload, integrity, and metadata."""

from __future__ import annotations

import hashlib
import io
from pathlib import Path

import pymupdf
import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.main import create_app
from app.services.hash_service import compute_sha256
from app.services.metadata_service import (
    extract_image_metadata,
    extract_pdf_metadata,
    extract_txt_metadata,
)


def _make_pdf_bytes(*, pages: int = 2, title: str = "DocuProof Cert", author: str = "ZeroBytes") -> bytes:
    doc = pymupdf.open()
    try:
        doc.set_metadata({"title": title, "author": author})
        for idx in range(pages):
            page = doc.new_page(width=595, height=842)
            page.insert_text((72, 100), f"Certificate Page {idx + 1}", fontsize=14)
        return doc.tobytes()
    finally:
        doc.close()


def _make_image_with_exif_bytes(fmt: str = "JPEG") -> bytes:
    img = Image.new("RGB", (320, 240), color=(250, 250, 250))
    draw = ImageDraw.Draw(img)
    draw.text((20, 20), "IMAGE METADATA TEST", fill=(0, 0, 0))
    exif = img.getexif()
    exif[271] = "ZeroBytesCamera"  # Make tag
    buf = io.BytesIO()
    img.save(buf, format=fmt, exif=exif)
    return buf.getvalue()


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_path = tmp_path / "data" / "test_docuproof.db"
    upload_dir = tmp_path / "uploads"
    monkeypatch.setenv("SQLITE_DB_PATH", str(db_path))
    monkeypatch.setenv("UPLOAD_STORAGE_DIR", str(upload_dir))
    app = create_app()
    return TestClient(app)


def test_health_endpoint(client: TestClient) -> None:
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_valid_pdf_upload_and_metadata(client: TestClient, tmp_path: Path) -> None:
    pdf_bytes = _make_pdf_bytes(pages=2, title="Degree Certificate", author="Registrar")
    expected_sha = hashlib.sha256(pdf_bytes).hexdigest()

    resp = client.post(
        "/api/v1/documents/upload",
        files={"file": ("../../degree_cert.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["document_id"].startswith("doc_")
    assert body["filename"] == "degree_cert.pdf"
    assert body["file_type"] == "pdf"
    assert body["mime_type"] == "application/pdf"
    assert body["sha256"] == expected_sha
    assert body["metadata"]["pdf"]["page_count"] == 2
    assert body["metadata"]["pdf"]["title"] == "Degree Certificate"
    assert body["metadata"]["pdf"]["author"] == "Registrar"

    stored_path = tmp_path / "uploads" / body["stored_filename"]
    assert stored_path.is_file()
    assert stored_path.read_bytes() == pdf_bytes

    get_resp = client.get(f"/api/v1/documents/{body['document_id']}")
    assert get_resp.status_code == 200
    assert get_resp.json()["sha256"] == expected_sha


def test_valid_image_upload_with_exif(client: TestClient) -> None:
    jpg_bytes = _make_image_with_exif_bytes("JPEG")
    resp = client.post(
        "/api/v1/documents/upload",
        files={"file": ("scan.jpg", jpg_bytes, "image/jpeg")},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["file_type"] == "jpg"
    assert body["metadata"]["image"]["width"] == 320
    assert body["metadata"]["image"]["height"] == 240
    assert body["metadata"]["image"]["image_format"] == "JPEG"
    assert body["metadata"]["image"]["exif"].get("Make") == "ZeroBytesCamera"


def test_valid_txt_upload_and_metadata(client: TestClient) -> None:
    txt_bytes = "Line 1: Aarav Sharma\nLine 2: 9.14 CGPA\n".encode("utf-8")
    resp = client.post(
        "/api/v1/documents/upload",
        files={"file": ("transcript.txt", txt_bytes, "text/plain")},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["file_type"] == "txt"
    assert body["mime_type"] == "text/plain"
    assert body["metadata"]["txt"]["character_count"] == len(txt_bytes.decode("utf-8"))
    assert body["metadata"]["txt"]["line_count"] == 2
    assert body["metadata"]["txt"]["encoding"] == "utf-8"


def test_unsupported_file_rejection(client: TestClient) -> None:
    exe_resp = client.post(
        "/api/v1/documents/upload",
        files={"file": ("payload.exe", b"MZ\x90\x00", "application/octet-stream")},
    )
    assert exe_resp.status_code == 400
    assert exe_resp.json()["error"]["code"] == "INVALID_FILE_TYPE"

    # Spoofed extension: PNG bytes uploaded as .pdf
    png_bytes = _make_image_with_exif_bytes("PNG")
    spoof_resp = client.post(
        "/api/v1/documents/upload",
        files={"file": ("spoofed.pdf", png_bytes, "application/pdf")},
    )
    assert spoof_resp.status_code == 400
    assert spoof_resp.json()["error"]["code"] == "INVALID_FILE_TYPE"

    # Wrong MIME type for valid .txt
    mime_resp = client.post(
        "/api/v1/documents/upload",
        files={"file": ("notes.txt", b"hello", "text/html")},
    )
    assert mime_resp.status_code == 400
    assert mime_resp.json()["error"]["code"] == "INVALID_FILE_TYPE"


def test_oversized_file_rejection(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MAX_UPLOAD_BYTES", "128")
    txt_bytes = b"A" * 256
    resp = client.post(
        "/api/v1/documents/upload",
        files={"file": ("big.txt", txt_bytes, "text/plain")},
    )
    assert resp.status_code == 413
    assert resp.json()["error"]["code"] == "FILE_TOO_LARGE"


def test_corrupted_file_handling(client: TestClient) -> None:
    bad_pdf = b"%PDF-1.4\ncorrupted-no-xref"
    pdf_resp = client.post(
        "/api/v1/documents/upload",
        files={"file": ("broken.pdf", bad_pdf, "application/pdf")},
    )
    assert pdf_resp.status_code == 422
    assert pdf_resp.json()["error"]["code"] == "UNPROCESSABLE_DOCUMENT"

    bad_jpg = b"\xff\xd8\xff\xe0corrupted-jpeg"
    jpg_resp = client.post(
        "/api/v1/documents/upload",
        files={"file": ("broken.jpg", bad_jpg, "image/jpeg")},
    )
    assert jpg_resp.status_code == 422
    assert jpg_resp.json()["error"]["code"] == "UNPROCESSABLE_DOCUMENT"


def test_sha256_generation_and_hash_comparison(client: TestClient) -> None:
    original_bytes = _make_pdf_bytes(pages=1, title="Original")
    assert compute_sha256(original_bytes) == hashlib.sha256(original_bytes).hexdigest()

    upload_resp = client.post(
        "/api/v1/documents/upload",
        files={"file": ("cert.pdf", original_bytes, "application/pdf")},
    )
    assert upload_resp.status_code == 201
    doc_id = upload_resp.json()["document_id"]

    # Re-upload identical file against specific document_id
    match_resp = client.post(
        f"/api/v1/documents/integrity/check?document_id={doc_id}",
        files={"file": ("cert_copy.pdf", original_bytes, "application/pdf")},
    )
    assert match_resp.status_code == 200
    match_body = match_resp.json()
    assert match_body["is_exact_match"] is True
    assert match_body["match_status"] == "exact_match"
    assert doc_id in match_body["matched_document_ids"]

    # Re-upload identical file without document_id (hash lookup)
    global_match_resp = client.post(
        "/api/v1/documents/integrity/check",
        files={"file": ("cert_copy.pdf", original_bytes, "application/pdf")},
    )
    assert global_match_resp.status_code == 200
    assert global_match_resp.json()["is_exact_match"] is True

    # Modified PDF (different content) -> mismatch
    modified_bytes = _make_pdf_bytes(pages=1, title="Tampered")
    mismatch_resp = client.post(
        f"/api/v1/documents/integrity/check?document_id={doc_id}",
        files={"file": ("tampered.pdf", modified_bytes, "application/pdf")},
    )
    assert mismatch_resp.status_code == 200
    mismatch_body = mismatch_resp.json()
    assert mismatch_body["is_exact_match"] is False
    assert mismatch_body["match_status"] == "mismatch"


def test_metadata_extractors_unit() -> None:
    pdf_meta = extract_pdf_metadata(_make_pdf_bytes(pages=3, title="Transcript", author="Admin"))
    assert pdf_meta.page_count == 3
    assert pdf_meta.title == "Transcript"
    assert pdf_meta.author == "Admin"

    img_meta = extract_image_metadata(_make_image_with_exif_bytes("JPEG"))
    assert (img_meta.width, img_meta.height) == (320, 240)
    assert img_meta.image_format == "JPEG"
    assert img_meta.exif["Make"] == "ZeroBytesCamera"

    txt_meta = extract_txt_metadata("\ufeffHello\nWorld".encode("utf-8"))
    assert txt_meta.encoding == "utf-8-sig"
    assert txt_meta.line_count == 2
    assert txt_meta.character_count == 11
