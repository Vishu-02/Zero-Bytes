"""Schemas for Phase 6 PDF structural forensics."""

from __future__ import annotations

from enum import Enum
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field

from app.schemas.visual_forensics import SeverityLevel


class PdfFindingCategory(str, Enum):
    """Category of PDF structural forensic finding."""

    METADATA_CHANGE = "metadata_change"
    FONT_CHANGE = "font_change"
    EMBEDDED_IMAGE_CHANGE = "embedded_image_change"
    PDF_OBJECT_CHANGE = "pdf_object_change"
    INCREMENTAL_UPDATE = "incremental_update"
    PAGE_STRUCTURE_CHANGE = "page_structure_change"


class PdfStructuralFinding(BaseModel):
    """A single structural difference or anomaly detected between PDFs."""

    category: PdfFindingCategory
    original_value: Optional[str] = None
    modified_value: Optional[str] = None
    page: Optional[int] = Field(default=None, ge=1)
    object_ref: Optional[str] = None
    severity: SeverityLevel
    confidence: float = Field(..., ge=0.0, le=1.0)
    evidence: str
    limitations: Optional[str] = None


class PdfSingleInspection(BaseModel):
    """Internal structural summary of a single PDF document."""

    document_id: str
    filename: str
    pdf_version: Optional[str] = None
    page_count: int = Field(..., ge=1)
    metadata: dict[str, str] = Field(default_factory=dict)
    revision_count: int = Field(..., ge=1)
    has_incremental_updates: bool = False
    recovered_earlier_revisions: int = Field(default=0, ge=0)
    indirect_object_count: int = Field(..., ge=0)
    object_type_counts: dict[str, int] = Field(default_factory=dict)
    fonts: list[dict[str, Any]] = Field(default_factory=list)
    embedded_images: list[dict[str, Any]] = Field(default_factory=list)
    pages: list[dict[str, Any]] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)


class PdfStructuralComparisonRequest(BaseModel):
    """Request body for comparing internal PDF structures."""

    original_document_id: str = Field(..., min_length=1)
    suspected_document_id: str = Field(..., min_length=1)


class PdfStructuralComparisonResponse(BaseModel):
    """Structured PDF structural comparison output."""

    original_document_id: str
    suspected_document_id: str
    overall_status: Literal[
        "structurally_identical",
        "harmless_reserialization",
        "structural_differences_detected",
    ]
    findings: list[PdfStructuralFinding] = Field(default_factory=list)
    original_summary: PdfSingleInspection
    suspected_summary: PdfSingleInspection
    warnings: list[str] = Field(default_factory=list)
    disclaimer: str = (
        "PDF metadata and structural differences are technical indicators for review and do not "
        "independently prove forgery. Legitimate PDF software can rewrite objects or metadata "
        "during saving or export."
    )
