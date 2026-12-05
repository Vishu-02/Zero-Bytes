"""Secure file validation for Phase 2 document uploads (PDF, PNG, JPG/JPEG, TXT)."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional

import pymupdf

from app.document_processing import (
    CorruptedDocumentError,
    DocumentType,
    detect_magic_type,
    load_and_validate_image,
    sanitize_filename,
)
from app.schemas.document import SupportedFileType

DEFAULT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB

_EXT_TO_FILE_TYPE: dict[str, SupportedFileType] = {
    ".pdf": SupportedFileType.PDF,
    ".png": SupportedFileType.PNG,
    ".jpg": SupportedFileType.JPG,
    ".jpeg": SupportedFileType.JPG,
    ".txt": SupportedFileType.TXT,
}

_FILE_TYPE_TO_MIMES: dict[SupportedFileType, set[str]] = {
    SupportedFileType.PDF: {"application/pdf", "application/x-pdf"},
    SupportedFileType.PNG: {"image/png"},
    SupportedFileType.JPG: {"image/jpeg", "image/jpg"},
    SupportedFileType.TXT: {"text/plain"},
}

_CANONICAL_MIME: dict[SupportedFileType, str] = {
    SupportedFileType.PDF: "application/pdf",
    SupportedFileType.PNG: "image/png",
    SupportedFileType.JPG: "image/jpeg",
    SupportedFileType.TXT: "text/plain",
}


class UploadValidationError(Exception):
    """Structured validation error mapped to standard API error responses."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int = 400,
        code: str = "VALIDATION_ERROR",
        details: Optional[dict[str, Any]] = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.details = details or {}


@dataclass(frozen=True)
class ValidatedUpload:
    """Result of validating an uploaded document."""

    sanitized_filename: str
    file_type: SupportedFileType
    mime_type: str
    file_size_bytes: int
    details: dict[str, Any] = field(default_factory=dict)


def get_max_upload_bytes() -> int:
    """Return configured maximum upload size in bytes from MAX_UPLOAD_BYTES env var."""
    raw = os.getenv("MAX_UPLOAD_BYTES", "").strip()
    if raw:
        try:
            value = int(raw)
            if value > 0:
                return value
        except ValueError:
            pass
    return DEFAULT_MAX_UPLOAD_BYTES


def _validate_txt_content(data: bytes) -> None:
    """Verify that raw bytes represent valid plain text without binary null bytes."""
    if b"\x00" in data:
        raise UploadValidationError(
            "Uploaded TXT file contains binary null bytes and is not valid plain text.",
            status_code=400,
            code="INVALID_FILE_TYPE",
        )
    if detect_magic_type(data) is not None:
        raise UploadValidationError(
            "Uploaded TXT file appears to be a binary PDF or image disguised as .txt.",
            status_code=400,
            code="INVALID_FILE_TYPE",
        )
    for encoding in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            data.decode(encoding)
            return
        except UnicodeDecodeError:
            continue
    raise UploadValidationError(
        "Uploaded TXT file could not be decoded as valid text.",
        status_code=422,
        code="UNPROCESSABLE_DOCUMENT",
    )


def _validate_pdf_content(data: bytes) -> None:
    """Verify that PDF bytes can be opened cleanly and contain at least one page."""
    doc = None
    try:
        doc = pymupdf.open(stream=data, filetype="pdf")
        if doc.is_encrypted:
            raise UploadValidationError(
                "Encrypted or password-protected PDFs cannot be processed.",
                status_code=422,
                code="UNPROCESSABLE_DOCUMENT",
            )
        if len(doc) == 0:
            raise UploadValidationError(
                "Uploaded PDF contains zero pages.",
                status_code=422,
                code="UNPROCESSABLE_DOCUMENT",
            )
    except UploadValidationError:
        raise
    except Exception as exc:
        raise UploadValidationError(
            f"Uploaded PDF is corrupted or unreadable: {exc}",
            status_code=422,
            code="UNPROCESSABLE_DOCUMENT",
        ) from exc
    finally:
        if doc is not None:
            doc.close()


def validate_uploaded_document(
    data: bytes,
    filename: str,
    *,
    content_type: Optional[str] = None,
    max_bytes: Optional[int] = None,
) -> ValidatedUpload:
    """Validate uploaded file extension, MIME type, size, magic bytes, and parsability."""
    safe_name = sanitize_filename(filename)
    ext = Path(safe_name).suffix.lower()

    if ext not in _EXT_TO_FILE_TYPE:
        raise UploadValidationError(
            f"Unsupported file extension '{ext or '(none)'}'. Allowed: .pdf, .png, .jpg, .jpeg, .txt.",
            status_code=400,
            code="INVALID_FILE_TYPE",
            details={"allowed_extensions": sorted(_EXT_TO_FILE_TYPE.keys())},
        )

    file_type = _EXT_TO_FILE_TYPE[ext]
    size_limit = max_bytes if max_bytes is not None else get_max_upload_bytes()

    if len(data) == 0:
        raise UploadValidationError(
            f"Uploaded file '{safe_name}' is empty (0 bytes).",
            status_code=400,
            code="VALIDATION_ERROR",
        )

    if len(data) > size_limit:
        raise UploadValidationError(
            f"Uploaded file '{safe_name}' ({len(data)} bytes) exceeds max limit of {size_limit} bytes.",
            status_code=413,
            code="FILE_TOO_LARGE",
            details={"max_bytes": size_limit, "received_bytes": len(data)},
        )

    if content_type:
        normalized_mime = content_type.split(";")[0].strip().lower()
        if normalized_mime and normalized_mime not in _FILE_TYPE_TO_MIMES[file_type]:
            raise UploadValidationError(
                f"MIME type '{normalized_mime}' is not valid for '{ext}' files.",
                status_code=400,
                code="INVALID_FILE_TYPE",
                details={"expected_mime_types": sorted(_FILE_TYPE_TO_MIMES[file_type])},
            )

    if file_type == SupportedFileType.TXT:
        _validate_txt_content(data)
    else:
        magic = detect_magic_type(data)
        expected_doc_type = DocumentType(file_type.value)
        if magic != expected_doc_type:
            raise UploadValidationError(
                f"File content does not match '{ext}' extension.",
                status_code=400,
                code="INVALID_FILE_TYPE",
            )
        if file_type == SupportedFileType.PDF:
            _validate_pdf_content(data)
        else:
            try:
                load_and_validate_image(data, expected_doc_type)
            except CorruptedDocumentError as exc:
                raise UploadValidationError(
                    exc.message,
                    status_code=422,
                    code="UNPROCESSABLE_DOCUMENT",
                ) from exc

    return ValidatedUpload(
        sanitized_filename=safe_name,
        file_type=file_type,
        mime_type=_CANONICAL_MIME[file_type],
        file_size_bytes=len(data),
    )
