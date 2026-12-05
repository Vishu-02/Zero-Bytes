"""Schemas and exceptions for DocuProof Phase 1 document processing."""

from __future__ import annotations

from enum import Enum
from typing import Any, Optional

import numpy as np
from pydantic import BaseModel, ConfigDict, Field


class DocumentType(str, Enum):
    """Supported input document types."""

    PDF = "pdf"
    JPG = "jpg"
    PNG = "png"


class ProcessingStatus(str, Enum):
    """Outcome status for document processing."""

    SUCCESS = "success"
    EMPTY = "empty"
    UNSUPPORTED = "unsupported"
    CORRUPTED = "corrupted"
    FAILED = "failed"


class DocumentProcessingError(Exception):
    """Base exception for document validation and processing failures."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "DOCUMENT_PROCESSING_ERROR",
        status: ProcessingStatus = ProcessingStatus.FAILED,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status = status


class EmptyDocumentError(DocumentProcessingError):
    """Raised when an uploaded file is empty (0 bytes) or contains no pages."""

    def __init__(self, message: str = "Uploaded file is empty.") -> None:
        super().__init__(
            message,
            code="EMPTY_DOCUMENT",
            status=ProcessingStatus.EMPTY,
        )


class UnsupportedDocumentError(DocumentProcessingError):
    """Raised when a file extension, MIME type, or magic header is unsupported."""

    def __init__(self, message: str = "Unsupported document format.") -> None:
        super().__init__(
            message,
            code="UNSUPPORTED_DOCUMENT",
            status=ProcessingStatus.UNSUPPORTED,
        )


class CorruptedDocumentError(DocumentProcessingError):
    """Raised when a PDF or image cannot be parsed or is structurally damaged."""

    def __init__(self, message: str = "Document is corrupted or unreadable.") -> None:
        super().__init__(
            message,
            code="CORRUPTED_DOCUMENT",
            status=ProcessingStatus.CORRUPTED,
        )


class DocumentSizeError(DocumentProcessingError):
    """Raised when a file exceeds the configured maximum upload size."""

    def __init__(self, message: str = "Document exceeds maximum allowed size.") -> None:
        super().__init__(
            message,
            code="DOCUMENT_TOO_LARGE",
            status=ProcessingStatus.FAILED,
        )


class PageImageInfo(BaseModel):
    """Metadata describing a rendered or prepared page image."""

    width: int = Field(..., ge=1, description="Image width in pixels.")
    height: int = Field(..., ge=1, description="Image height in pixels.")
    dpi: Optional[int] = Field(
        default=None,
        ge=1,
        description="Rendering DPI for PDF pages, or source DPI if known.",
    )
    color_mode: str = Field(..., description="Color mode of the source/normalized image (e.g. RGB).")
    channels: int = Field(..., ge=1, description="Number of channels in the normalized RGB image.")
    ocr_ready_shape: tuple[int, ...] = Field(
        ...,
        description="Array shape (height, width) of the OCR-ready grayscale image.",
    )
    preprocessing_applied: list[str] = Field(
        default_factory=list,
        description="Ordered list of preprocessing steps applied for OCR readiness.",
    )
    saved_path: Optional[str] = Field(
        default=None,
        description="Optional path if the rendered/prepared image was written to an output directory.",
    )


class PageResult(BaseModel):
    """Per-page extraction and image preparation result."""

    model_config = ConfigDict(arbitrary_types_allowed=True)

    page_number: int = Field(..., ge=1, description="1-based page index.")
    has_embedded_text: bool = Field(
        default=False,
        description="Whether extractable digital text was found on this page.",
    )
    extracted_text: Optional[str] = Field(
        default=None,
        description="Normalized digital text extracted from this page, if available.",
    )
    image_info: PageImageInfo
    rgb_image: Optional[np.ndarray] = Field(
        default=None,
        exclude=True,
        description="In-memory RGB uint8 image array for QR detection and visual forensics.",
    )
    ocr_image: Optional[np.ndarray] = Field(
        default=None,
        exclude=True,
        description="In-memory preprocessed grayscale uint8 image array ready for Phase 2 OCR.",
    )


class DocumentProcessingResult(BaseModel):
    """Structured output returned by the Phase 1 document processing pipeline."""

    filename: str = Field(..., description="Sanitized original filename.")
    file_type: Optional[DocumentType] = Field(
        default=None,
        description="Validated document type (pdf, jpg, png).",
    )
    mime_type: Optional[str] = Field(
        default=None,
        description="Detected MIME type based on validated content.",
    )
    file_size_bytes: int = Field(default=0, ge=0, description="Original file size in bytes.")
    sha256: Optional[str] = Field(
        default=None,
        description="SHA-256 hex digest of the original unmodified document bytes.",
    )
    number_of_pages: int = Field(default=0, ge=0, description="Total number of pages processed.")
    has_embedded_text: bool = Field(
        default=False,
        description="True if any page contains extractable embedded digital text.",
    )
    extracted_text: Optional[str] = Field(
        default=None,
        description="Combined embedded digital text across pages, if available.",
    )
    pages: list[PageResult] = Field(
        default_factory=list,
        description="Per-page image metadata, text, and in-memory OCR-ready arrays.",
    )
    processing_status: ProcessingStatus = Field(
        ...,
        description="Overall processing outcome status.",
    )
    error_code: Optional[str] = Field(
        default=None,
        description="Machine-readable error code when processing_status != 'success'.",
    )
    error_message: Optional[str] = Field(
        default=None,
        description="Human-readable error explanation when processing_status != 'success'.",
    )
    metadata: dict[str, Any] = Field(
        default_factory=dict,
        description="Additional document-level metadata (e.g. PDF metadata, render DPI).",
    )
