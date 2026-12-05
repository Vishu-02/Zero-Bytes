"""SQLAlchemy ORM models for DocuProof shared cloud persistence."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _new_uuid() -> str:
    return str(uuid.uuid4())


class Issuer(Base):
    """Issuing educational institution metadata."""

    __tablename__ = "issuers"

    issuer_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    domain: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    contact_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )

    public_keys: Mapped[list["TrustedPublicKey"]] = relationship(
        back_populates="issuer", cascade="all, delete-orphan"
    )
    issued_documents: Mapped[list["IssuedDocument"]] = relationship(back_populates="issuer")
    user_profiles: Mapped[list["UserProfile"]] = relationship(back_populates="issuer")


class UserProfile(Base):
    """Trusted server-side user profile storing authoritative RBAC role (issuer/verifier)."""

    __tablename__ = "user_profiles"
    __table_args__ = (
        CheckConstraint("role IN ('issuer', 'verifier')", name="ck_user_profiles_role"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    role: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    institution_id: Mapped[Optional[str]] = mapped_column(
        String(64),
        ForeignKey("issuers.issuer_id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )

    issuer: Mapped[Optional["Issuer"]] = relationship(back_populates="user_profiles")


class TrustedPublicKey(Base):
    """Trusted Ed25519 public keys registered for signature verification (no private keys)."""

    __tablename__ = "trusted_public_keys"

    key_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    issuer_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("issuers.issuer_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    algorithm: Mapped[str] = mapped_column(String(32), nullable=False, default="Ed25519")
    public_key_pem: Mapped[str] = mapped_column(Text, nullable=False)
    fingerprint_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    revoked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)

    issuer: Mapped["Issuer"] = relationship(back_populates="public_keys")
    signatures: Mapped[list["SignatureMetadata"]] = relationship(back_populates="public_key")


class IssuedDocument(Base):
    """Issued certificate record containing canonical payload, hash, and cloud storage pointer."""

    __tablename__ = "issued_documents"
    __table_args__ = (
        Index("ix_issued_documents_student_id", "student_id"),
        Index("ix_issued_documents_pdf_sha256", "pdf_sha256"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_new_uuid)
    certificate_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    issuer_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("issuers.issuer_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    recipient_name: Mapped[str] = mapped_column(String(120), nullable=False)
    student_id: Mapped[str] = mapped_column(String(64), nullable=False)
    institution_name: Mapped[str] = mapped_column(String(150), nullable=False)
    program_name: Mapped[str] = mapped_column(String(150), nullable=False)
    degree_or_credential: Mapped[str] = mapped_column(String(120), nullable=False)
    grade_or_score: Mapped[str] = mapped_column(String(40), nullable=False)
    issue_date: Mapped[str] = mapped_column(String(10), nullable=False)
    schema_version: Mapped[str] = mapped_column(String(16), nullable=False, default="1.0")
    canonical_payload: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    canonical_payload_json: Mapped[str] = mapped_column(Text, nullable=False)
    pdf_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    pdf_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    storage_bucket: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    storage_path: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)

    issuer: Mapped["Issuer"] = relationship(back_populates="issued_documents")
    signature_metadata: Mapped[Optional["SignatureMetadata"]] = relationship(
        back_populates="document", uselist=False, cascade="all, delete-orphan"
    )
    verifications: Mapped[list["VerificationRecord"]] = relationship(back_populates="issued_document")


class SignatureMetadata(Base):
    """Cryptographic signature metadata bound to an issued document and trusted key."""

    __tablename__ = "signature_metadata"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_new_uuid)
    document_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("issued_documents.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    certificate_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    key_id: Mapped[str] = mapped_column(
        String(128),
        ForeignKey("trusted_public_keys.key_id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    algorithm: Mapped[str] = mapped_column(String(32), nullable=False, default="Ed25519")
    signature_b64url: Mapped[str] = mapped_column(Text, nullable=False)
    payload_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    signed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)

    document: Mapped["IssuedDocument"] = relationship(back_populates="signature_metadata")
    public_key: Mapped["TrustedPublicKey"] = relationship(back_populates="signatures")


class VerificationRecord(Base):
    """Shared verification run history accessible across all team laptops."""

    __tablename__ = "verification_history"
    __table_args__ = (
        Index("ix_verification_history_created_at", "created_at"),
        Index("ix_verification_history_submitted_sha256", "submitted_sha256"),
    )

    verification_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    issued_document_id: Mapped[Optional[str]] = mapped_column(
        String(64),
        ForeignKey("issued_documents.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    certificate_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    submitted_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    submitted_file_type: Mapped[str] = mapped_column(String(16), nullable=False)
    submitted_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    submitted_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    overall_status: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    qr_status: Mapped[str] = mapped_column(String(32), nullable=False)
    signature_status: Mapped[str] = mapped_column(String(32), nullable=False)
    signature_valid: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    key_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    risk_score: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    risk_classification: Mapped[Optional[str]] = mapped_column(String(24), nullable=True)
    verdict_label: Mapped[str] = mapped_column(String(160), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    field_comparisons: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    checks_performed: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    verified_by_user_id: Mapped[Optional[str]] = mapped_column(
        String(64),
        ForeignKey("user_profiles.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    verified_by_node: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)

    issued_document: Mapped[Optional["IssuedDocument"]] = relationship(back_populates="verifications")
    discrepancies: Mapped[list["VerificationDiscrepancy"]] = relationship(
        back_populates="verification", cascade="all, delete-orphan"
    )


class VerificationDiscrepancy(Base):
    """Detected field mismatches or forensic anomalies recorded during verification."""

    __tablename__ = "detected_discrepancies"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_new_uuid)
    verification_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("verification_history.verification_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    severity: Mapped[str] = mapped_column(String(24), nullable=False)
    field_name: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    signed_value: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    extracted_value: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    source_module: Mapped[str] = mapped_column(String(64), nullable=False, default="ocr_comparison")
    bounding_box: Mapped[Optional[dict[str, Any]]] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)

    verification: Mapped["VerificationRecord"] = relationship(back_populates="discrepancies")
