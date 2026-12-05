"""Schemas for Phase 7 central combined forensic engine and unified risk assessment."""

from __future__ import annotations

from enum import Enum
from typing import Any, Optional

from pydantic import BaseModel, Field

from app.schemas.comparison import BoundingBox
from app.schemas.visual_forensics import SeverityLevel


class AnalysisStatus(str, Enum):
    """Overall status of the combined forensic pipeline."""

    VERIFIED_MATCH = "VERIFIED MATCH"
    DIFFERENCES_DETECTED = "DIFFERENCES DETECTED"
    SUSPICIOUS_ANOMALIES = "SUSPICIOUS ANOMALIES"
    ANALYSIS_INCOMPLETE = "ANALYSIS INCOMPLETE"
    REFERENCE_UNAVAILABLE = "REFERENCE UNAVAILABLE"


class RiskClassification(str, Enum):
    """Explainable risk tier derived from combined forensic findings."""

    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class UnifiedFinding(BaseModel):
    """Normalized forensic finding emitted by any Phase 2–6 module."""

    finding_id: str
    category: str
    description: str
    original_value: Optional[str] = None
    modified_value: Optional[str] = None
    page: Optional[int] = Field(default=None, ge=1)
    bounding_box: Optional[BoundingBox] = None
    severity: SeverityLevel
    confidence: float = Field(..., ge=0.0, le=1.0)
    source_module: str
    dedup_key: Optional[str] = Field(default=None, exclude=True)


class RiskFactorContribution(BaseModel):
    """Breakdown of how a finding category contributed to the overall risk score."""

    category: str
    finding_count: int = Field(..., ge=1)
    unique_group_count: int = Field(..., ge=1)
    weight_applied: float = Field(..., ge=0.0)
    points_contributed: float = Field(..., ge=0.0)
    explanation: str


class RiskAssessment(BaseModel):
    """Explainable 0–100 risk score and classification."""

    risk_score: int = Field(..., ge=0, le=100)
    risk_classification: RiskClassification
    explanation: str
    contributions: list[RiskFactorContribution] = Field(default_factory=list)
    deduplicated_finding_groups: int = Field(default=0, ge=0)


class ForensicAnalysisRequest(BaseModel):
    """Request body for the unified Phase 7 forensic analysis endpoint."""

    submitted_document_id: str = Field(..., min_length=1)
    reference_document_id: Optional[str] = Field(
        default=None,
        description="Trusted reference document ID. If omitted or missing, status is REFERENCE UNAVAILABLE.",
    )
    include_visual_artifacts: bool = False
    dpi: int = Field(default=200, ge=72, le=300)
    risk_weights: Optional[dict[str, float]] = None


class UnifiedForensicReport(BaseModel):
    """Comprehensive Phase 7 forensic report combining Phases 1–6."""

    report_id: str
    submitted_document_id: str
    reference_document_id: Optional[str] = None
    analysis_status: AnalysisStatus
    risk_assessment: RiskAssessment
    findings: list[UnifiedFinding] = Field(default_factory=list)
    module_summaries: dict[str, Any] = Field(default_factory=dict)
    limitations: list[str] = Field(default_factory=list)
    disclaimer: str = (
        "This forensic report aggregates technical indicators from file integrity, text comparison, "
        "code decoding, visual forensics, and PDF structure analysis. Individual differences such as "
        "a SHA-256 mismatch, metadata update, or pixel difference do not independently prove forgery; "
        "authentic status requires corroboration against a trusted issuer record."
    )
