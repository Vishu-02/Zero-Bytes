"""Document upload, metadata, integrity, and standard API error schemas."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any, Optional

from pydantic import BaseModel, Field


class SupportedFileType(str, Enum):
    """Supported Phase 2 upload document types."""

    PDF = "pdf"
    PNG = "png"
    JPG = "jpg"
    TXT = "txt"


class PdfMetadata(BaseModel):
    """Extracted metadata for PDF documents."""

    page_count: int = Field(..., ge=1)
    title: Optional[str] = None
    author: Optional[str] = None
    raw_metadata: dict[str, Any] = Field(default_factory=dict)


class ImageMetadata(BaseModel):
    """Extracted metadata for PNG and JPEG images."""

    width: int = Field(..., ge=1)
    height: int = Field(..., ge=1)
    image_format: str
    exif: dict[str, Any] = Field(default_factory=dict)


class TxtMetadata(BaseModel):
    """Extracted metadata for plain-text documents."""

    character_count: int = Field(..., ge=0)
    line_count: int = Field(..., ge=0)
    encoding: str


class DocumentMetadata(BaseModel):
    """Unified metadata container across PDF, Image, and TXT documents."""

    file_type: SupportedFileType
    pdf: Optional[PdfMetadata] = None
    image: Optional[ImageMetadata] = None
    txt: Optional[TxtMetadata] = None


class DocumentUploadResponse(BaseModel):
    """Response returned after secure upload, hashing, and metadata extraction."""

    document_id: str
    filename: str
    file_type: SupportedFileType
    mime_type: str
    file_size_bytes: int = Field(..., ge=1)
    sha256: str
    stored_filename: str
    uploaded_at: datetime
    metadata: DocumentMetadata
    integrity_note: str = (
        "SHA-256 records byte-level identity of the uploaded file; "
        "it does not independently prove cryptographic or content authenticity."
    )


class StoredDocumentInfo(BaseModel):
    """Persisted document integrity record."""

    document_id: str
    filename: str
    file_type: SupportedFileType
    mime_type: str
    file_size_bytes: int
    sha256: str
    stored_filename: str
    uploaded_at: datetime


class IntegrityMatchStatus(str, Enum):
    """Outcome of a SHA-256 byte-level integrity comparison."""

    EXACT_MATCH = "exact_match"
    MISMATCH = "mismatch"
    NOT_FOUND = "not_found"


class HashComparisonResponse(BaseModel):
    """Response returned by SHA-256 hash comparison checks."""

    target_document_id: Optional[str] = None
    checked_filename: str
    checked_sha256: str
    stored_sha256: Optional[str] = None
    is_exact_match: bool
    match_status: IntegrityMatchStatus
    matched_document_ids: list[str] = Field(default_factory=list)
    message: str
    disclaimer: str = (
        "SHA-256 comparison establishes byte-for-byte equality against a previously stored "
        "hash only; it does not prove document authenticity or absence of pre-upload forgery."
    )


class ErrorDetail(BaseModel):
    """Standard API error detail matching docs/API_CONTRACT.md."""

    code: str
    message: str
    details: dict[str, Any] = Field(default_factory=dict)


class ErrorResponse(BaseModel):
    """Standard API error envelope matching docs/API_CONTRACT.md."""

    error: ErrorDetail
    request_id: str
