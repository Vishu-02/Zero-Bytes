
from datetime import date
from pydantic import BaseModel, ConfigDict, Field


class CertificatePayload(BaseModel):
    """
    Defines the official certificate information.
    """

    model_config = ConfigDict(extra="forbid")

    document_id: str = Field(min_length=1)
    student_name: str = Field(min_length=1)
    institution_name: str = Field(min_length=1)
    course: str = Field(min_length=1)
    grade: str = Field(min_length=1)
    issue_date: date
    schema_version: str = "1.0"
    key_id: str = Field(min_length=1)


class IssueCertificateRequest(CertificatePayload):
    """Data received when issuing a certificate."""
    pass


class IssueCertificateResponse(BaseModel):
    """Data returned after certificate issuance."""

    document_id: str
    certificate_data: CertificatePayload
    signature: str
    signature_algorithm: str
    qr_payload: str


class VerificationResponse(BaseModel):
    """Result returned after document verification."""

    document_id: str | None = None
    signature_valid: bool
    document_data_match: bool | None = None
    ocr_match: bool | None = None
    discrepancies: list[str] = Field(default_factory=list)
    verification_message: str

