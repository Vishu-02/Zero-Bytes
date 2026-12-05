"""API v1 endpoints for document issuance."""

import base64
import uuid
from datetime import date

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.crypto.key_manager import KeyManager
from app.crypto.signatures import sign_certificate_payload
from app.issuance.pdf_generator import generate_certificate_pdf
from app.qr.generator import generate_qr_code
from app.qr.schemas import SignedCertificateEnvelope
from app.schemas.certificate import CertificatePayload

router = APIRouter(prefix="/documents", tags=["Documents"])

_DEFAULT_KEY_ID = "issuer-ed25519-2026-v1"


class FrontendIssueRequest(BaseModel):
    """Request schema matching frontend/lib/contracts.ts IssueCertificateRequest."""

    recipient_name: str = Field(min_length=1)
    student_id: str = Field(min_length=1)
    institution_name: str = Field(min_length=1)
    program_name: str = Field(min_length=1)
    degree_or_credential: str = Field(min_length=1)
    grade_or_score: str = Field(min_length=1)
    issue_date: date
    certificate_id: str | None = None


def _build_minimal_pdf(
    cert_id: str,
    recipient_name: str,
    institution_name: str,
    course: str,
    grade: str,
    issue_date: str,
) -> bytes:
    """Build a minimal valid PDF 1.4 document containing certificate details."""
    lines = [
        "DocuProof Digital Certificate",
        f"Certificate ID: {cert_id}",
        f"Recipient: {recipient_name}",
        f"Institution: {institution_name}",
        f"Program: {course}",
        f"Grade: {grade}",
        f"Issue Date: {issue_date}",
    ]
    text_ops = ["BT", "/F1 14 Tf", "72 720 Td"]
    for idx, line in enumerate(lines):
        safe = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        if idx > 0:
            text_ops.append("0 -24 Td")
        text_ops.append(f"({safe}) Tj")
    text_ops.append("ET")
    stream_data = "\n".join(text_ops).encode("latin-1", errors="replace")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        (
            b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n"
        ),
        (
            f"4 0 obj\n<< /Length {len(stream_data)} >>\nstream\n".encode("ascii")
            + stream_data
            + b"\nendstream\nendobj\n"
        ),
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    ]

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(pdf))
        pdf.extend(obj)

    xref_pos = len(pdf)
    pdf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    pdf.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    pdf.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "ascii"
        )
    )
    return bytes(pdf)


def get_key_manager() -> KeyManager:
    """Return the configured KeyManager instance."""
    return KeyManager()


@router.post(
    "/issue",
    summary="Sign a certificate payload and generate its QR envelope",
)
async def issue_document_endpoint(payload: FrontendIssueRequest) -> dict:
    """Validate, sign with Ed25519, and generate a QR envelope for a certificate."""
    cert_id = payload.certificate_id or (
        f"CERT-{payload.issue_date.year}-{uuid.uuid4().hex[:6].upper()}"
    )

    cert_payload = CertificatePayload(
        document_id=cert_id,
        student_name=payload.recipient_name,
        institution_name=payload.institution_name,
        course=f"{payload.degree_or_credential} - {payload.program_name}",
        grade=payload.grade_or_score,
        issue_date=payload.issue_date,
        schema_version="1.0",
        key_id=_DEFAULT_KEY_ID,
    )

    key_manager = get_key_manager()
    key_manager.get_or_create_dev_key(_DEFAULT_KEY_ID)

    sig_result = sign_certificate_payload(cert_payload, key_manager)
    envelope = SignedCertificateEnvelope(
        certificate_data=cert_payload,
        signature=sig_result.signature,
        signature_algorithm=sig_result.signature_algorithm,
        key_id=sig_result.key_id,
        schema_version=cert_payload.schema_version,
    )
    _, qr_b64, envelope_json = generate_qr_code(envelope)
    _, pdf_bytes = generate_certificate_pdf(
        payload=cert_payload,
        qr_png_bytes=base64.b64decode(qr_b64),
    )

    return {
        "certificate_id": cert_id,
        "key_id": sig_result.key_id,
        "algorithm": sig_result.signature_algorithm,
        "signature": sig_result.signature,
        "canonical_payload": cert_payload.model_dump(mode="json"),
        "pdf_filename": f"{cert_id}.pdf",
        "pdf_mime_type": "application/pdf",
        "pdf_base64": base64.b64encode(pdf_bytes).decode("ascii"),
        "qr_image_base64": qr_b64,
        "qr_payload": envelope_json,
    }
