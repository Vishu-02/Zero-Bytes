"""Core Phase 1 document validation and processing orchestrator."""

from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Optional

from .image_handler import process_image_bytes
from .pdf_handler import DEFAULT_PDF_RENDER_DPI, process_pdf_bytes
from .schemas import (
    DocumentProcessingError,
    DocumentProcessingResult,
    DocumentSizeError,
    DocumentType,
    EmptyDocumentError,
    PageResult,
    ProcessingStatus,
    UnsupportedDocumentError,
)

DEFAULT_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB

_EXTENSION_TO_TYPE: dict[str, DocumentType] = {
    ".pdf": DocumentType.PDF,
    ".jpg": DocumentType.JPG,
    ".jpeg": DocumentType.JPG,
    ".png": DocumentType.PNG,
}

_TYPE_TO_MIME: dict[DocumentType, str] = {
    DocumentType.PDF: "application/pdf",
    DocumentType.JPG: "image/jpeg",
    DocumentType.PNG: "image/png",
}


def sanitize_filename(filename: str) -> str:
    """Return a safe display basename without directory traversal or control characters."""
    cleaned = filename.replace("\x00", "").strip().replace("\\", "/")
    basename = Path(cleaned).name
    return basename or "unnamed_document"


def detect_magic_type(data: bytes) -> Optional[DocumentType]:
    """Detect supported document type from file magic bytes."""
    if data.startswith(b"%PDF-"):
        return DocumentType.PDF
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return DocumentType.PNG
    if data.startswith(b"\xff\xd8\xff"):
        return DocumentType.JPG
    return None


def validate_document_bytes(
    data: bytes,
    filename: str,
    *,
    max_file_size_bytes: int = DEFAULT_MAX_FILE_SIZE_BYTES,
) -> tuple[DocumentType, str]:
    """Validate file extension, size, and magic-byte signature.

    Args:
        data: Raw uploaded document bytes.
        filename: Original filename (used only for extension check and metadata).
        max_file_size_bytes: Maximum permitted file size in bytes.

    Returns:
        Tuple of (DocumentType, MIME type string).

    Raises:
        EmptyDocumentError: If ``data`` is empty.
        DocumentSizeError: If ``data`` exceeds ``max_file_size_bytes``.
        UnsupportedDocumentError: If extension or magic bytes are unsupported or mismatched.
    """
    safe_name = sanitize_filename(filename)
    ext = Path(safe_name).suffix.lower()

    if ext not in _EXTENSION_TO_TYPE:
        raise UnsupportedDocumentError(
            f"Unsupported file extension '{ext or '(none)'}'. Allowed extensions: .pdf, .jpg, .jpeg, .png."
        )

    if len(data) == 0:
        raise EmptyDocumentError(f"File '{safe_name}' is empty (0 bytes).")

    if len(data) > max_file_size_bytes:
        raise DocumentSizeError(
            f"File '{safe_name}' ({len(data)} bytes) exceeds maximum allowed size of {max_file_size_bytes} bytes."
        )

    expected_type = _EXTENSION_TO_TYPE[ext]
    magic_type = detect_magic_type(data)
    if magic_type is None:
        raise UnsupportedDocumentError(
            f"File '{safe_name}' does not have a valid PDF, JPG, or PNG magic-byte header."
        )

    if magic_type != expected_type:
        raise UnsupportedDocumentError(
            f"File extension '{ext}' does not match detected file content type '{magic_type.value}'."
        )

    return expected_type, _TYPE_TO_MIME[expected_type]


def process_document_bytes(
    data: bytes,
    filename: str,
    *,
    dpi: int = DEFAULT_PDF_RENDER_DPI,
    max_file_size_bytes: int = DEFAULT_MAX_FILE_SIZE_BYTES,
    output_dir: Optional[Path] = None,
    raise_on_error: bool = False,
) -> DocumentProcessingResult:
    """Validate and process raw PDF, JPG, or PNG bytes for Phase 2 OCR and forensics.

    The input bytes are never mutated. If ``output_dir`` is provided, rendered/normalized
    page images are written there without modifying any original source file.
    """
    safe_name = sanitize_filename(filename)
    file_size = len(data)
    sha256_hex = hashlib.sha256(data).hexdigest() if file_size > 0 else None

    doc_type: Optional[DocumentType] = None
    mime_type: Optional[str] = None

    try:
        doc_type, mime_type = validate_document_bytes(
            data,
            safe_name,
            max_file_size_bytes=max_file_size_bytes,
        )

        if doc_type == DocumentType.PDF:
            pages, pdf_meta = process_pdf_bytes(
                data,
                dpi=dpi,
                output_dir=output_dir,
            )
            page_texts = [p.extracted_text for p in pages if p.has_embedded_text and p.extracted_text]
            has_embedded_text = len(page_texts) > 0
            combined_text = "\n\n".join(page_texts) if has_embedded_text else None
            metadata = pdf_meta
        else:
            rgb_array, ocr_array, image_info = process_image_bytes(
                data,
                doc_type,
                output_dir=output_dir,
            )
            pages = [
                PageResult(
                    page_number=1,
                    has_embedded_text=False,
                    extracted_text=None,
                    image_info=image_info,
                    rgb_image=rgb_array,
                    ocr_image=ocr_array,
                )
            ]
            has_embedded_text = False
            combined_text = None
            metadata = {"source_kind": "image"}

        return DocumentProcessingResult(
            filename=safe_name,
            file_type=doc_type,
            mime_type=mime_type,
            file_size_bytes=file_size,
            sha256=sha256_hex,
            number_of_pages=len(pages),
            has_embedded_text=has_embedded_text,
            extracted_text=combined_text,
            pages=pages,
            processing_status=ProcessingStatus.SUCCESS,
            metadata=metadata,
        )

    except DocumentProcessingError as exc:
        if raise_on_error:
            raise
        return DocumentProcessingResult(
            filename=safe_name,
            file_type=doc_type,
            mime_type=mime_type,
            file_size_bytes=file_size,
            sha256=sha256_hex,
            number_of_pages=0,
            has_embedded_text=False,
            extracted_text=None,
            pages=[],
            processing_status=exc.status,
            error_code=exc.code,
            error_message=exc.message,
        )
    except Exception as exc:
        if raise_on_error:
            raise
        return DocumentProcessingResult(
            filename=safe_name,
            file_type=doc_type,
            mime_type=mime_type,
            file_size_bytes=file_size,
            sha256=sha256_hex,
            number_of_pages=0,
            has_embedded_text=False,
            extracted_text=None,
            pages=[],
            processing_status=ProcessingStatus.FAILED,
            error_code="UNEXPECTED_PROCESSING_ERROR",
            error_message=str(exc),
        )


def process_document_file(
    file_path: str | Path,
    *,
    dpi: int = DEFAULT_PDF_RENDER_DPI,
    max_file_size_bytes: int = DEFAULT_MAX_FILE_SIZE_BYTES,
    output_dir: Optional[Path] = None,
    raise_on_error: bool = False,
) -> DocumentProcessingResult:
    """Read a document from disk in read-only mode and process it without modifying the original."""
    path = Path(file_path)
    if not path.is_file():
        if raise_on_error:
            raise FileNotFoundError(f"Document not found: {path}")
        return DocumentProcessingResult(
            filename=sanitize_filename(path.name),
            processing_status=ProcessingStatus.FAILED,
            error_code="FILE_NOT_FOUND",
            error_message=f"Document not found: {path}",
        )

    raw_bytes = path.read_bytes()
    return process_document_bytes(
        raw_bytes,
        path.name,
        dpi=dpi,
        max_file_size_bytes=max_file_size_bytes,
        output_dir=output_dir,
        raise_on_error=raise_on_error,
    )
