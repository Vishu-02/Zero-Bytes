"""Unit tests for DocuProof Phase 1 document processing module."""

from __future__ import annotations

import hashlib
import io
import json
from pathlib import Path

import numpy as np
import pymupdf
import pytest
from PIL import Image, ImageDraw

from app.document_processing import (
    CorruptedDocumentError,
    DocumentProcessingResult,
    DocumentSizeError,
    DocumentType,
    EmptyDocumentError,
    ProcessingStatus,
    UnsupportedDocumentError,
    process_document_bytes,
    process_document_file,
    sanitize_filename,
)


def _make_digital_pdf_bytes(pages_text: list[str]) -> bytes:
    """Create an in-memory PDF with selectable digital text on each page."""
    doc = pymupdf.open()
    try:
        for text in pages_text:
            page = doc.new_page(width=595, height=842)  # A4
            page.insert_text((72, 100), text, fontsize=14)
        return doc.tobytes()
    finally:
        doc.close()


def _make_scanned_pdf_bytes(width: int = 800, height: int = 600) -> bytes:
    """Create an in-memory image-only PDF (no embedded text layer)."""
    img = Image.new("RGB", (width, height), color=(245, 245, 245))
    draw = ImageDraw.Draw(img)
    draw.rectangle([40, 40, width - 40, height - 40], outline=(20, 20, 20), width=3)
    draw.text((80, 120), "SCANNED CERTIFICATE", fill=(10, 10, 10))
    buf = io.BytesIO()
    img.save(buf, format="PNG")

    doc = pymupdf.open()
    try:
        page = doc.new_page(width=width, height=height)
        page.insert_image(pymupdf.Rect(0, 0, width, height), stream=buf.getvalue())
        return doc.tobytes()
    finally:
        doc.close()


def _make_image_bytes(
    fmt: str,
    size: tuple[int, int] = (600, 400),
    mode: str = "RGB",
) -> bytes:
    """Create an in-memory PNG or JPEG image."""
    color = (250, 250, 250, 255) if mode == "RGBA" else (250, 250, 250)
    img = Image.new(mode, size, color=color)
    draw = ImageDraw.Draw(img)
    draw.text((30, 30), "DOCUPROOF IMAGE TEST", fill=(0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


def test_digital_pdf_processing() -> None:
    pdf_bytes = _make_digital_pdf_bytes(["DocuProof Certificate\nRecipient: Aarav Sharma"])
    result = process_document_bytes(pdf_bytes, "certificate.pdf", dpi=150)

    assert isinstance(result, DocumentProcessingResult)
    assert result.processing_status == ProcessingStatus.SUCCESS
    assert result.filename == "certificate.pdf"
    assert result.file_type == DocumentType.PDF
    assert result.mime_type == "application/pdf"
    assert result.number_of_pages == 1
    assert result.has_embedded_text is True
    assert result.extracted_text is not None
    assert "Aarav Sharma" in result.extracted_text

    page = result.pages[0]
    assert page.page_number == 1
    assert page.has_embedded_text is True
    assert page.image_info.dpi == 150
    assert page.image_info.channels == 3
    assert isinstance(page.rgb_image, np.ndarray)
    assert isinstance(page.ocr_image, np.ndarray)
    assert page.ocr_image.ndim == 2

    # Ensure JSON serialization works cleanly and excludes raw NumPy arrays
    payload = json.loads(result.model_dump_json())
    assert payload["processing_status"] == "success"
    assert "rgb_image" not in payload["pages"][0]
    assert "ocr_image" not in payload["pages"][0]


def test_scanned_pdf_has_no_embedded_text_and_renders_image() -> None:
    pdf_bytes = _make_scanned_pdf_bytes()
    result = process_document_bytes(pdf_bytes, "scanned_cert.pdf", dpi=150)

    assert result.processing_status == ProcessingStatus.SUCCESS
    assert result.file_type == DocumentType.PDF
    assert result.number_of_pages == 1
    assert result.has_embedded_text is False
    assert result.extracted_text is None
    assert result.pages[0].has_embedded_text is False
    assert result.pages[0].ocr_image is not None
    assert result.pages[0].ocr_image.dtype == np.uint8


def test_multipage_pdf_processing() -> None:
    pdf_bytes = _make_digital_pdf_bytes(["Page One Text", "Page Two Text", "Page Three Text"])
    result = process_document_bytes(pdf_bytes, "multipage.pdf", dpi=100)

    assert result.processing_status == ProcessingStatus.SUCCESS
    assert result.number_of_pages == 3
    assert result.has_embedded_text is True
    assert [p.page_number for p in result.pages] == [1, 2, 3]
    assert "Page One Text" in (result.pages[0].extracted_text or "")
    assert "Page Two Text" in (result.pages[1].extracted_text or "")
    assert "Page Three Text" in (result.pages[2].extracted_text or "")
    assert "Page Three Text" in (result.extracted_text or "")


@pytest.mark.parametrize(
    ("fmt", "filename", "expected_type", "expected_mime", "mode"),
    [
        ("PNG", "sample.png", DocumentType.PNG, "image/png", "RGBA"),
        ("JPEG", "sample.jpg", DocumentType.JPG, "image/jpeg", "RGB"),
        ("JPEG", "sample.JPEG", DocumentType.JPG, "image/jpeg", "RGB"),
    ],
)
def test_image_processing_and_ocr_preparation(
    fmt: str,
    filename: str,
    expected_type: DocumentType,
    expected_mime: str,
    mode: str,
) -> None:
    img_bytes = _make_image_bytes(fmt, size=(500, 300), mode=mode)
    result = process_document_bytes(img_bytes, filename)

    assert result.processing_status == ProcessingStatus.SUCCESS
    assert result.file_type == expected_type
    assert result.mime_type == expected_mime
    assert result.number_of_pages == 1
    assert result.has_embedded_text is False
    assert result.extracted_text is None

    page = result.pages[0]
    assert page.image_info.color_mode == "RGB"
    assert page.image_info.channels == 3
    assert "upscaled_for_ocr" in page.image_info.preprocessing_applied
    assert "clahe_contrast_normalization" in page.image_info.preprocessing_applied
    assert page.ocr_image is not None
    assert page.ocr_image.shape[1] >= 1000


def test_empty_file_handling() -> None:
    result = process_document_bytes(b"", "empty.pdf")
    assert result.processing_status == ProcessingStatus.EMPTY
    assert result.error_code == "EMPTY_DOCUMENT"

    with pytest.raises(EmptyDocumentError):
        process_document_bytes(b"", "empty.pdf", raise_on_error=True)


def test_unsupported_extension_and_spoofed_magic_bytes() -> None:
    ext_result = process_document_bytes(b"hello world", "notes.txt")
    assert ext_result.processing_status == ProcessingStatus.UNSUPPORTED
    assert ext_result.error_code == "UNSUPPORTED_DOCUMENT"

    png_bytes = _make_image_bytes("PNG")
    spoofed_result = process_document_bytes(png_bytes, "actually_png.pdf")
    assert spoofed_result.processing_status == ProcessingStatus.UNSUPPORTED

    with pytest.raises(UnsupportedDocumentError):
        process_document_bytes(b"MZ\x90\x00", "malware.exe", raise_on_error=True)


@pytest.mark.parametrize(
    ("bad_bytes", "filename"),
    [
        (b"%PDF-1.4\n%corrupted-body-without-xref", "broken.pdf"),
        (b"\x89PNG\r\n\x1a\nbroken-png-data", "broken.png"),
        (b"\xff\xd8\xff\xe0broken-jpeg-data", "broken.jpg"),
    ],
)
def test_corrupted_files_return_corrupted_status(bad_bytes: bytes, filename: str) -> None:
    result = process_document_bytes(bad_bytes, filename)
    assert result.processing_status == ProcessingStatus.CORRUPTED
    assert result.error_code == "CORRUPTED_DOCUMENT"

    with pytest.raises(CorruptedDocumentError):
        process_document_bytes(bad_bytes, filename, raise_on_error=True)


def test_oversized_file_rejected() -> None:
    png_bytes = _make_image_bytes("PNG")
    result = process_document_bytes(png_bytes, "large.png", max_file_size_bytes=100)
    assert result.processing_status == ProcessingStatus.FAILED
    assert result.error_code == "DOCUMENT_TOO_LARGE"

    with pytest.raises(DocumentSizeError):
        process_document_bytes(
            png_bytes,
            "large.png",
            max_file_size_bytes=100,
            raise_on_error=True,
        )


def test_original_file_preserved_on_disk(tmp_path: Path) -> None:
    original_pdf = tmp_path / "original_certificate.pdf"
    pdf_bytes = _make_digital_pdf_bytes(["Immutable Original Document"])
    original_pdf.write_bytes(pdf_bytes)

    before_hash = hashlib.sha256(original_pdf.read_bytes()).hexdigest()
    before_mtime = original_pdf.stat().st_mtime_ns

    output_dir = tmp_path / "rendered"
    result = process_document_file(original_pdf, dpi=150, output_dir=output_dir)

    assert result.processing_status == ProcessingStatus.SUCCESS
    assert result.sha256 == before_hash
    assert original_pdf.read_bytes() == pdf_bytes
    assert original_pdf.stat().st_mtime_ns == before_mtime
    assert result.pages[0].image_info.saved_path is not None
    assert Path(result.pages[0].image_info.saved_path).is_file()


def test_filename_sanitization() -> None:
    assert sanitize_filename("../../etc/passwd.pdf") == "passwd.pdf"
    assert sanitize_filename("..\\..\\secret\\doc.png\x00") == "doc.png"
