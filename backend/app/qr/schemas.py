"""Pydantic schemas for QR code generation and decoding."""

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.certificate import CertificatePayload


class SignedCertificateEnvelope(BaseModel):
    """Signed certificate envelope embedded inside a DocuProof QR code."""

    model_config = ConfigDict(extra="forbid")

    certificate_data: CertificatePayload
    signature: str = Field(min_length=1)
    signature_algorithm: str = Field(default="Ed25519", min_length=1)
    key_id: str = Field(min_length=1)
    schema_version: str = Field(default="1.0", min_length=1)


class QRGenerateResponse(BaseModel):
    """Response returned after generating a QR code for a signed envelope."""

    document_id: str
    key_id: str
    qr_image_path: str
    qr_image_base64: str
    envelope_json: str


class QRDecodeResponse(BaseModel):
    """Response returned after decoding and verifying an uploaded QR image."""

    decoded: bool
    signature_valid: bool
    document_id: str | None = None
    key_id: str | None = None
    certificate_data: CertificatePayload | None = None
    verification_message: str
