"""Shared certificate issuance and verification schemas aligned with docs/API_CONTRACT.md."""

from __future__ import annotations

import re
from enum import Enum
from typing import Any, Optional

from pydantic import BaseModel, Field, field_validator

from app.schemas.comparison import BoundingBox
from app.schemas.forensic_report import UnifiedForensicReport


class CanonicalCertificatePayload(BaseModel):
    """Canonical certificate payload signed with Ed25519."""

    schema_version: str = "1.0"
    certificate_id: str
    issuer_id: str
    key_id: str
    recipient_name: str
    student_id: str
    institution_name: str
    program_name: str
    degree_or_credential: str
    grade_or_score: str
    issue_date: str


class IssueCertificateRequest(BaseModel):
    """Request schema for POST /api/v1/documents/issue."""

    recipient_name: str = Field(..., min_length=2, max_length=120)
    student_id: str = Field(..., min_length=2, max_length=64)
    institution_name: str = Field(..., min_length=2, max_length=150)
    program_name: str = Field(..., min_length=2, max_length=150)
    degree_or_credential: str = Field(..., min_length=2, max_length=120)
    grade_or_score: str = Field(..., min_length=1, max_length=40)
    issue_date: str
    certificate_id: Optional[str] = None

    @field_validator(
        "recipient_name",
        "student_id",
        "institution_name",
        "program_name",
        "degree_or_credential",
        "grade_or_score",
        mode="before",
    )
    @classmethod
    def _strip_text(cls, value: Any) -> Any:
        return value.strip() if isinstance(value, str) else value

    @field_validator("student_id")
    @classmethod
    def _validate_student_id(cls, value: str) -> str:
        if not re.fullmatch(r"[A-Za-z0-9_-]{2,64}", value):
            raise ValueError("student_id must be 2..64 alphanumeric, hyphen, or underscore characters.")
        return value

    @field_validator("issue_date")
    @classmethod
    def _validate_iso_date(cls, value: str) -> str:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value.strip()):
            raise ValueError("issue_date must be in YYYY-MM-DD format.")
        return value.strip()


class IssueCertificateResponse(BaseModel):
    """Response schema for POST /api/v1/documents/issue."""

    certificate_id: str
    key_id: str
    algorithm: str = "Ed25519"
    signature: str
    canonical_payload: CanonicalCertificatePayload
    pdf_filename: str
    pdf_mime_type: str = "application/pdf"
    pdf_base64: str


class OverallVerificationStatus(str, Enum):
    """Allowed overall_status values from docs/API_CONTRACT.md."""

    VERIFIED = "verified"
    DISCREPANCY_DETECTED = "discrepancy_detected"
    SIGNATURE_INVALID = "signature_invalid"
    QR_UNREADABLE = "qr_unreadable"
    VISUAL_ANOMALY_REVIEW = "visual_anomaly_review"


class QrCheckStatus(str, Enum):
    """Allowed qr_check.status values."""

    DECODED = "decoded"
    MISSING = "missing"
    UNREADABLE = "unreadable"
    MALFORMED_PAYLOAD = "malformed_payload"


class SignatureCheckStatus(str, Enum):
    """Allowed signature_check.status values."""

    VALID = "valid"
    INVALID = "invalid"
    UNKNOWN_KEY = "unknown_key"
    NOT_CHECKED = "not_checked"


class QrCheck(BaseModel):
    status: QrCheckStatus
    message: str


class SignatureCheck(BaseModel):
    status: SignatureCheckStatus
    signature_valid: bool
    key_id: Optional[str] = None
    algorithm: Optional[str] = None
    message: str


class FieldComparison(BaseModel):
    field: str
    signed_value: str
    extracted_value: Optional[str] = None
    match: bool
    similarity: float = Field(..., ge=0.0, le=1.0)
    ocr_confidence: float = Field(..., ge=0.0, le=1.0)
    bounding_box: Optional[BoundingBox] = None


class Discrepancy(BaseModel):
    code: str
    severity: str
    field: Optional[str] = None
    description: str
    bounding_box: Optional[BoundingBox] = None


class VisualAnomaly(BaseModel):
    code: Optional[str] = None
    severity: Optional[str] = None
    field: Optional[str] = None
    description: str
    bounding_box: Optional[BoundingBox] = None


class AnnotatedPreview(BaseModel):
    mime_type: str = "image/png"
    width: int
    height: int
    image_base64: str


class ForensicReportSummary(BaseModel):
    verdict_label: str
    summary: str
    disclaimer: str
    checks_performed: list[str]


class VerifyDocumentResponse(BaseModel):
    """Response schema for POST /api/v1/documents/verify matching frontend/lib/contracts.ts."""

    verification_id: str
    overall_status: OverallVerificationStatus
    qr_check: QrCheck
    signature_check: SignatureCheck
    signed_payload: Optional[CanonicalCertificatePayload] = None
    field_comparisons: list[FieldComparison] = Field(default_factory=list)
    discrepancies: list[Discrepancy] = Field(default_factory=list)
    visual_anomalies: list[VisualAnomaly] = Field(default_factory=list)
    annotated_preview: Optional[AnnotatedPreview] = None
    forensic_report: ForensicReportSummary
    combined_forensics: Optional[UnifiedForensicReport] = None
