"""Schemas for Phase 5 image and visual forensics."""

from __future__ import annotations

from enum import Enum
from typing import Literal, Optional

from pydantic import BaseModel, Field

from app.schemas.comparison import BoundingBox


class VisualFindingType(str, Enum):
    """Category of visual forensic finding."""

    PIXEL_DIFFERENCE = "pixel_difference"
    SMALL_REGION_EDIT = "small_region_edit"
    COMPRESSION_OR_RESIZE_NOISE = "compression_or_resize_noise"
    COPY_MOVE_SUSPECT = "copy_move_suspect"
    SPLICING_BOUNDARY_ANOMALY = "splicing_boundary_anomaly"
    VISUAL_TEXT_TAMPERING = "visual_text_tampering"
    FONT_COLOR_OR_ALIGNMENT_INCONSISTENCY = "font_color_or_alignment_inconsistency"


class SeverityLevel(str, Enum):
    """Severity classification for a visual finding."""

    INFO = "info"
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class VisualDifferenceFinding(BaseModel):
    """Single localized or global visual forensic finding."""

    page: int = Field(..., ge=1)
    bounding_box: BoundingBox
    difference_type: VisualFindingType
    severity: SeverityLevel
    confidence: float = Field(..., ge=0.0, le=1.0)
    original_region_ref: str
    modified_region_ref: str
    related_text: Optional[str] = None
    mean_pixel_delta: Optional[float] = None
    changed_pixel_count: Optional[int] = None
    description: str
    limitations: Optional[str] = None


class PageVisualArtifacts(BaseModel):
    """Per-page visual comparison metrics and base64-encoded visualization images."""

    page: int = Field(..., ge=1)
    width: int = Field(..., ge=1)
    height: int = Field(..., ge=1)
    aligned_dimensions: tuple[int, int]
    was_resized_to_match: bool = False
    global_mean_abs_diff: float = Field(..., ge=0.0)
    changed_pixel_ratio: float = Field(..., ge=0.0, le=1.0)
    diff_heatmap_base64: Optional[str] = None
    highlighted_image_base64: Optional[str] = None


class VisualForensicsRequest(BaseModel):
    """Request body for comparing visual appearance of two stored documents."""

    original_document_id: str = Field(..., min_length=1)
    suspected_document_id: str = Field(..., min_length=1)
    include_heatmaps: bool = True
    include_highlighted_images: bool = True
    dpi: int = Field(default=200, ge=72, le=300)


class VisualForensicsResponse(BaseModel):
    """Structured output from Phase 5 image and visual forensics."""

    original_document_id: str
    suspected_document_id: str
    overall_status: Literal[
        "visually_identical",
        "harmless_compression_or_resize",
        "visual_anomalies_detected",
    ]
    pages_compared: int = Field(..., ge=1)
    findings: list[VisualDifferenceFinding] = Field(default_factory=list)
    page_artifacts: list[PageVisualArtifacts] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    disclaimer: str = (
        "Visual and pixel-level differences are forensic indicators for human review only. "
        "A pixel difference, compression artifact, or local anomaly does not automatically "
        "prove document forgery."
    )
