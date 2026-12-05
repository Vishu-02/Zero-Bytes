"""Separate metadata extraction modules for PDF, Image, and TXT documents."""

from __future__ import annotations

import io
from typing import Any

import pymupdf
from PIL import ExifTags, Image

from app.schemas.document import (
    DocumentMetadata,
    ImageMetadata,
    PdfMetadata,
    SupportedFileType,
    TxtMetadata,
)


def _to_json_safe(value: Any) -> Any:
    """Convert EXIF or PDF metadata values into JSON-serializable primitives."""
    if isinstance(value, (str, int, float, bool)) or value is None:
        return value
    if isinstance(value, bytes):
        return value.decode("utf-8", errors="replace")
    if isinstance(value, (list, tuple)):
        return [_to_json_safe(item) for item in value]
    if isinstance(value, dict):
        return {str(k): _to_json_safe(v) for k, v in value.items()}
    return str(value)


def extract_pdf_metadata(data: bytes) -> PdfMetadata:
    """Extract page count, title, author, and document metadata from PDF bytes."""
    doc = pymupdf.open(stream=data, filetype="pdf")
    try:
        raw_meta = {
            str(k): _to_json_safe(v)
            for k, v in (doc.metadata or {}).items()
            if v not in (None, "")
        }
        return PdfMetadata(
            page_count=len(doc),
            title=raw_meta.get("title") or None,
            author=raw_meta.get("author") or None,
            raw_metadata=raw_meta,
        )
    finally:
        doc.close()


def extract_image_metadata(data: bytes) -> ImageMetadata:
    """Extract dimensions, format, and available EXIF metadata from image bytes."""
    with Image.open(io.BytesIO(data)) as img:
        width, height = img.size
        image_format = (img.format or "UNKNOWN").upper()
        exif_dict: dict[str, Any] = {}
        raw_exif = img.getexif()
        if raw_exif:
            for tag_id, val in raw_exif.items():
                tag_name = ExifTags.TAGS.get(tag_id, str(tag_id))
                exif_dict[str(tag_name)] = _to_json_safe(val)

        return ImageMetadata(
            width=int(width),
            height=int(height),
            image_format=image_format,
            exif=exif_dict,
        )


def detect_txt_encoding_and_decode(data: bytes) -> tuple[str, str]:
    """Detect plain-text encoding deterministically and decode bytes to string."""
    if data.startswith(b"\xef\xbb\xbf"):
        return "utf-8-sig", data.decode("utf-8-sig")
    if data.startswith((b"\xff\xfe", b"\xfe\xff")):
        return "utf-16", data.decode("utf-16")
    try:
        return "utf-8", data.decode("utf-8")
    except UnicodeDecodeError:
        try:
            return "cp1252", data.decode("cp1252")
        except UnicodeDecodeError:
            return "latin-1", data.decode("latin-1")


def extract_txt_metadata(data: bytes) -> TxtMetadata:
    """Extract character count, line count, and encoding from plain-text bytes."""
    encoding, text = detect_txt_encoding_and_decode(data)
    line_count = len(text.splitlines()) if text else 0
    return TxtMetadata(
        character_count=len(text),
        line_count=line_count,
        encoding=encoding,
    )


def extract_metadata(data: bytes, file_type: SupportedFileType) -> DocumentMetadata:
    """Dispatch metadata extraction to the appropriate format-specific extractor."""
    if file_type == SupportedFileType.PDF:
        return DocumentMetadata(file_type=file_type, pdf=extract_pdf_metadata(data))
    if file_type in (SupportedFileType.PNG, SupportedFileType.JPG):
        return DocumentMetadata(file_type=file_type, image=extract_image_metadata(data))
    if file_type == SupportedFileType.TXT:
        return DocumentMetadata(file_type=file_type, txt=extract_txt_metadata(data))
    raise ValueError(f"Unsupported file type for metadata extraction: {file_type}")
