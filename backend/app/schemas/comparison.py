"""Schemas for Phase 3 text extraction, certificate field parsing, and document comparison."""

from __future__ import annotations

from enum import Enum
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field

from app.schemas.document import SupportedFileType


class BoundingBox(BaseModel):
    """Normalized page-relative bounding box (0.0 to 1.0)."""

    page: int = Field(..., ge=1)
    x: float = Field(..., ge=0.0, le=1.0)
    y: float = Field(..., ge=0.0, le=1.0)
    width: float = Field(..., ge=0.0, le=1.0)
    height: float = Field(..., ge=0.0, le=1.0)


class TextBlock(BaseModel):
    """Extracted text segment with optional bounding box and OCR confidence."""

    page: int = Field(..., ge=1)
    block_index: int = Field(..., ge=0)
    text: str
    source: Literal["pdf_text", "ocr", "txt"]
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    bounding_box: Optional[BoundingBox] = None


class TextSpanStyle(BaseModel):
    """Formatting and coordinate metadata for a digital PDF text span."""

    page: int = Field(..., ge=1)
    text: str
    font_family: str
    font_size: float = Field(..., gt=0.0)
    font_color: str
    is_bold: bool = False
    is_italic: bool = False
    bounding_box: BoundingBox


class ExtractedPage(BaseModel):
    """Page-level extracted text and blocks."""

    page_number: int = Field(..., ge=1)
    has_extractable_text: bool
    text: str
    normalized_text: str
    blocks: list[TextBlock] = Field(default_factory=list)
    spans: list[TextSpanStyle] = Field(default_factory=list)
    average_confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)


class TextExtractionResponse(BaseModel):
    """Structured response returned by the Phase 3 text extraction service/API."""

    document_id: str
    filename: str
    file_type: SupportedFileType
    extraction_method: str
    has_extractable_text: bool
    page_count: int = Field(..., ge=1)
    original_text: str
    normalized_text: str
    pages: list[ExtractedPage] = Field(default_factory=list)
    average_ocr_confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    warnings: list[str] = Field(default_factory=list)


class FieldDifference(BaseModel):
    """Detected difference or uncertainty in a structured certificate field."""

    field: str
    original_value: str
    suspected_value: str
    change_type: Literal["changed", "added", "removed", "uncertain"]
    confidence: float = Field(..., ge=0.0, le=1.0)
    note: Optional[str] = None


class TextDiffSegment(BaseModel):
    """Line-level diff segment between original and suspected documents."""

    change_type: Literal["added", "removed", "replaced"]
    original_text: Optional[str] = None
    suspected_text: Optional[str] = None
    original_line_range: Optional[tuple[int, int]] = None
    suspected_line_range: Optional[tuple[int, int]] = None
    page_hint: Optional[int] = None


class CharacterDiff(BaseModel):
    """Exact character-level difference without whitespace or punctuation normalization."""

    change_type: Literal["insert", "delete", "replace"]
    category: Literal["whitespace", "punctuation", "newline", "tab", "character", "mixed"]
    original_chars: str
    suspected_chars: str
    original_index: int = Field(..., ge=0)
    suspected_index: int = Field(..., ge=0)
    original_end: int = Field(..., ge=0)
    suspected_end: int = Field(..., ge=0)
    line_number: int = Field(..., ge=1)
    column_number: int = Field(..., ge=1)


class FormattingDiff(BaseModel):
    """Detected formatting difference (font, size, color, style, coordinates) separate from content."""

    page: int = Field(..., ge=1)
    text: str
    changed_attributes: list[str] = Field(default_factory=list)
    original_style: TextSpanStyle
    suspected_style: TextSpanStyle


class ComparisonStatus(str, Enum):
    """Overall textual comparison outcome."""

    IDENTICAL = "identical"
    DIFFERENCES_DETECTED = "differences_detected"
    UNCERTAIN_OCR = "uncertain_ocr"


class DocumentComparisonRequest(BaseModel):
    """Request body for comparing two uploaded documents by document_id."""

    original_document_id: str = Field(..., min_length=1)
    suspected_document_id: str = Field(..., min_length=1)
    normalize_for_ocr_noise: bool = True


class DocumentComparisonResponse(BaseModel):
    """Structured comparison output between an original and suspected document."""

    original_document_id: str
    suspected_document_id: str
    overall_status: ComparisonStatus
    similarity_ratio: float = Field(..., ge=0.0, le=1.0)
    added_text: list[TextDiffSegment] = Field(default_factory=list)
    removed_text: list[TextDiffSegment] = Field(default_factory=list)
    replaced_text: list[TextDiffSegment] = Field(default_factory=list)
    has_exact_text_differences: bool = False
    character_diffs: list[CharacterDiff] = Field(default_factory=list)
    has_formatting_differences: bool = False
    formatting_diffs: list[FormattingDiff] = Field(default_factory=list)
    changed_fields: list[FieldDifference] = Field(default_factory=list)
    uncertain_fields: list[FieldDifference] = Field(default_factory=list)
    original_fields: dict[str, str] = Field(default_factory=dict)
    suspected_fields: dict[str, str] = Field(default_factory=dict)
    confidence_info: dict[str, Any] = Field(default_factory=dict)
    disclaimer: str = (
        "Textual differences and OCR confidence flags are indicators for human review only. "
        "They do not independently prove document forgery, and OCR recognition errors should not "
        "be treated as confirmed document modifications."
    )
