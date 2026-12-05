"""Schemas for Phase 4 QR code and barcode detection and comparison."""

from __future__ import annotations

from enum import Enum
from typing import Literal, Optional

from pydantic import BaseModel, Field

from app.schemas.comparison import BoundingBox
from app.schemas.document import SupportedFileType


class CodeKind(str, Enum):
    """High-level category of detected machine-readable code."""

    QR_CODE = "qr_code"
    BARCODE = "barcode"


class DetectedCode(BaseModel):
    """A detected QR code or barcode on a document page."""

    code_kind: CodeKind
    format: str
    payload: Optional[str] = None
    page: int = Field(..., ge=1)
    bounding_box: BoundingBox
    pixel_dimensions: tuple[int, int]
    readable: bool = True
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    decoder: str
    warning: Optional[str] = None


class CodeScanResponse(BaseModel):
    """Response returned by QR code and barcode scanning on a stored document."""

    document_id: str
    filename: str
    file_type: SupportedFileType
    page_count: int = Field(..., ge=1)
    total_codes_detected: int = Field(..., ge=0)
    qr_count: int = Field(..., ge=0)
    barcode_count: int = Field(..., ge=0)
    unreadable_count: int = Field(..., ge=0)
    codes: list[DetectedCode] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    security_note: str = (
        "Decoded QR and barcode payloads are treated as untrusted data and are never "
        "automatically opened. Decoding a code does not prove certificate authenticity."
    )


class CodeDifference(BaseModel):
    """Detected difference between codes in an original and suspected document."""

    change_type: Literal["added", "removed", "replaced", "relocated"]
    code_kind: CodeKind
    original_code: Optional[DetectedCode] = None
    suspected_code: Optional[DetectedCode] = None
    details: str


class CodeComparisonRequest(BaseModel):
    """Request body for comparing QR codes and barcodes across two documents."""

    original_document_id: str = Field(..., min_length=1)
    suspected_document_id: str = Field(..., min_length=1)


class CodeComparisonResponse(BaseModel):
    """Structured comparison of QR codes and barcodes between two documents."""

    original_document_id: str
    suspected_document_id: str
    overall_status: Literal["identical", "anomalies_detected", "no_codes_found"]
    original_code_count: int = Field(..., ge=0)
    suspected_code_count: int = Field(..., ge=0)
    differences: list[CodeDifference] = Field(default_factory=list)
    original_codes: list[DetectedCode] = Field(default_factory=list)
    suspected_codes: list[DetectedCode] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    disclaimer: str = (
        "Detected QR or barcode differences are anomalies for human review and do not "
        "independently confirm forgery. A valid or matching code payload alone does not "
        "prove document authenticity."
    )
