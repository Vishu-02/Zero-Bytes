"""API v1 endpoints for document issuance and verification."""

import base64
import difflib
import re
import uuid
from datetime import date
from pathlib import Path

import fitz
from fastapi import APIRouter, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

from app.crypto.key_manager import KeyManager
from app.crypto.signatures import sign_certificate_payload
from app.issuance.pdf_generator import generate_certificate_pdf
from app.qr.decoder import decode_and_verify_qr
from app.qr.generator import generate_qr_code
from app.qr.schemas import SignedCertificateEnvelope
from app.schemas.certificate import CertificatePayload, VerificationResponse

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


_ALLOWED_VERIFY_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg"}
_MAX_VERIFY_BYTES = 10 * 1024 * 1024  # 10 MB


def _normalize_text(value: str) -> str:
    """Collapse whitespace and lowercase for deterministic text comparison."""
    return re.sub(r"\s+", " ", value).strip().lower()


def _compare_pdf_text_with_payload(
    pdf_text: str,
    cert_data: CertificatePayload,
) -> tuple[list[dict], list[dict]]:
    """Compare signed CertificatePayload fields against extracted PDF text."""
    norm_pdf = _normalize_text(pdf_text)
    lines = [line.strip() for line in pdf_text.splitlines() if line.strip()]

    field_specs = [
        ("certificate_id", cert_data.document_id, ("document id:", "certificate id:")),
        ("recipient_name", cert_data.student_name, ("recipient:", "this is to certify that")),
        ("institution_name", cert_data.institution_name, ()),
        ("program_name", cert_data.course, ("program:", "completed the requirements for")),
        ("grade_or_score", cert_data.grade, ("grade / standing:", "grade:")),
        ("issue_date", cert_data.issue_date.isoformat(), ("issue date:",)),
    ]

    comparisons: list[dict] = []
    discrepancies: list[dict] = []

    for field_name, signed_value, prefixes in field_specs:
        norm_signed = _normalize_text(signed_value)
        if norm_signed and norm_signed in norm_pdf:
            comparisons.append(
                {
                    "field": field_name,
                    "signed_value": signed_value,
                    "extracted_value": signed_value,
                    "match": True,
                    "similarity": 1.0,
                    "ocr_confidence": 1.0,
                    "bounding_box": None,
                }
            )
            continue

        best_line: str | None = None
        best_ratio = 0.0
        for line in lines:
            candidate = line
            lower_line = line.lower()
            for prefix in prefixes:
                if lower_line.startswith(prefix):
                    candidate = line[len(prefix) :].strip()
                    break
            ratio = difflib.SequenceMatcher(
                None, norm_signed, _normalize_text(candidate)
            ).ratio()
            if ratio > best_ratio:
                best_ratio = ratio
                best_line = candidate

        comparisons.append(
            {
                "field": field_name,
                "signed_value": signed_value,
                "extracted_value": best_line,
                "match": False,
                "similarity": round(best_ratio, 3),
                "ocr_confidence": 1.0 if lines else 0.0,
                "bounding_box": None,
            }
        )
        discrepancies.append(
            {
                "code": "PDF_CONTENT_MISMATCH",
                "severity": "high",
                "field": field_name,
                "description": (
                    f"Visible PDF text ({best_line!r}) does not match signed "
                    f"value ({signed_value!r}) for '{field_name}'."
                    if best_line
                    else f"Signed value ({signed_value!r}) for '{field_name}' was not found in visible PDF text."
                ),
                "bounding_box": None,
            }
        )

    return comparisons, discrepancies


def _run_yakub_text_extraction(
    *,
    file_bytes: bytes,
    document_id: str,
    filename: str,
    ext: str,
) -> tuple[str | None, str, list[str]]:
    """Run Yakub's text/OCR extraction module with safe fallback on missing deps or failure.

    Returns `(extracted_text, ocr_status, performed_checks)`.
    """
    try:
        from app.schemas.document import SupportedFileType
        from app.services.text_extraction_service import extract_document_text
    except ImportError:
        return None, "UNAVAILABLE", []

    ext_map = {
        ".pdf": SupportedFileType.PDF,
        ".png": SupportedFileType.PNG,
        ".jpg": SupportedFileType.JPEG,
        ".jpeg": SupportedFileType.JPEG,
    }
    file_type = ext_map.get(ext)
    if file_type is None:
        return None, "NOT_RUN", []

    try:
        extraction = extract_document_text(
            file_bytes,
            document_id=document_id,
            filename=filename,
            file_type=file_type,
        )
    except Exception:
        return None, "FAILED", []

    method = (extraction.extraction_method or "").lower()
    if "tesseract" in method or "ocr" in method or "hybrid" in method:
        return extraction.original_text, "COMPLETED", ["ocr_extraction"]
    return extraction.original_text, "NOT_NEEDED", ["pdf_text_extraction"]


def _build_verify_response(
    *,
    decoded: bool,
    signature_valid: bool,
    document_id: str | None,
    key_id: str | None,
    message: str,
    signed_payload: dict | None = None,
    field_comparisons: list[dict] | None = None,
    discrepancies: list[dict] | None = None,
    checks_performed: list[str] | None = None,
    ocr_status: str = "NOT_RUN",
) -> dict:
    """Build a VerifyDocumentResponse matching frontend/lib/contracts.ts."""
    comparisons = field_comparisons or []
    discrepancy_list = discrepancies or []

    if not decoded:
        overall_status = "qr_unreadable"
        verdict_label = "QR Code Unreadable — Cannot Verify"
    elif not signature_valid:
        overall_status = "signature_invalid"
        verdict_label = "Invalid Signature — Do Not Trust"
    elif discrepancy_list:
        overall_status = "discrepancy_detected"
        verdict_label = "Discrepancy Detected — Manual Review Required"
    else:
        overall_status = "verified"
        verdict_label = "Verified Authentic"

    is_unknown_key = (
        decoded
        and not signature_valid
        and "public key lookup failed" in message.lower()
    )
    signature_status = (
        "not_checked"
        if not decoded
        else ("valid" if signature_valid else ("unknown_key" if is_unknown_key else "invalid"))
    )

    summary = message
    if decoded and signature_valid and discrepancy_list:
        summary = (
            f"{message} However, {len(discrepancy_list)} visible-content "
            "discrepancy(ies) were detected between the PDF text and the signed payload."
        )

    return {
        "verification_id": f"VER-{uuid.uuid4().hex[:8].upper()}",
        "overall_status": overall_status,
        "document_id": document_id,
        "signature_valid": signature_valid,
        "verification_message": summary,
        "qr_check": {
            "status": "decoded" if decoded else "unreadable",
            "found": decoded,
            "decoded": decoded,
            "message": message if not decoded else "QR code decoded successfully.",
        },
        "signature_check": {
            "status": signature_status,
            "signature_valid": signature_valid,
            "valid": signature_valid,
            "key_id": key_id,
            "algorithm": "Ed25519",
            "message": message,
        },
        "signed_payload": signed_payload,
        "field_comparisons": comparisons,
        "discrepancies": discrepancy_list,
        "visual_anomalies": [],
        "annotated_preview": None,
        "forensic_report": {
            "verdict_label": verdict_label,
            "summary": summary,
            "disclaimer": (
                "PDF text extraction and visual checks are indicators for human review "
                "and do not independently constitute proof of forgery."
            ),
            "checks_performed": checks_performed or ["file_validation", "qr_decoding"],
            "ocr_status": ocr_status,
        },
    }


@router.post(
    "/verify",
    summary="Verify an uploaded certificate PDF or image via QR + Ed25519 signature",
)
async def verify_document_endpoint(
    file: UploadFile = File(...),
) -> dict:
    """Extract QR from an uploaded PDF/image and verify its Ed25519 signature."""
    filename = file.filename or ""
    ext = Path(filename).suffix.lower()
    if ext not in _ALLOWED_VERIFY_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Allowed extensions: .pdf, .png, .jpg, .jpeg",
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(file_bytes) > _MAX_VERIFY_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Uploaded file exceeds the 10 MB size limit.",
        )

    key_manager = get_key_manager()

    if ext == ".pdf":
        try:
            doc = fitz.open(stream=file_bytes, filetype="pdf")
        except Exception as exc:
            raise HTTPException(
                status_code=400, detail="Invalid or corrupted PDF file."
            ) from exc

        try:
            if doc.page_count == 0:
                return _build_verify_response(
                    decoded=False,
                    signature_valid=False,
                    document_id=None,
                    key_id=None,
                    message="Uploaded PDF has no pages.",
                )
            last_result = None
            for page in doc:
                result = None
                for dpi in (200, 300):
                    pix = page.get_pixmap(dpi=dpi)
                    candidate = decode_and_verify_qr(pix.tobytes("png"), key_manager)
                    last_result = candidate
                    if candidate.decoded:
                        result = candidate
                        break

                if result is None:
                    for img_info in page.get_images(full=True):
                        extracted = doc.extract_image(img_info[0])
                        img_bytes = extracted.get("image")
                        if not img_bytes:
                            continue
                        candidate = decode_and_verify_qr(img_bytes, key_manager)
                        last_result = candidate
                        if candidate.decoded:
                            result = candidate
                            break

                if result is not None and result.decoded:
                    checks = [
                        "file_validation",
                        "qr_decoding",
                        "ed25519_signature_verification",
                    ]
                    comparisons: list[dict] = []
                    discrepancies: list[dict] = []
                    ocr_status = "NOT_RUN"
                    if result.signature_valid and result.certificate_data:
                        extracted_text, ocr_status, extract_checks = _run_yakub_text_extraction(
                            file_bytes=file_bytes,
                            document_id=result.document_id or "unknown",
                            filename=filename or "document.pdf",
                            ext=ext,
                        )
                        checks.extend(extract_checks)
                        if not extracted_text and ocr_status == "UNAVAILABLE":
                            pdf_text = "\n".join(p.get_text("text") for p in doc)
                            if pdf_text.strip():
                                extracted_text = pdf_text
                                checks.append("pdf_text_extraction")
                        if extracted_text and extracted_text.strip():
                            comparisons, discrepancies = _compare_pdf_text_with_payload(
                                extracted_text, result.certificate_data
                            )
                            checks.append("field_comparison")

                    return _build_verify_response(
                        decoded=True,
                        signature_valid=result.signature_valid,
                        document_id=result.document_id,
                        key_id=result.key_id,
                        message=result.verification_message,
                        signed_payload=(
                            result.certificate_data.model_dump(mode="json")
                            if result.certificate_data
                            else None
                        ),
                        field_comparisons=comparisons,
                        discrepancies=discrepancies,
                        checks_performed=checks,
                        ocr_status=ocr_status,
                    )
            return _build_verify_response(
                decoded=False,
                signature_valid=False,
                document_id=None,
                key_id=None,
                message=(
                    last_result.verification_message
                    if last_result
                    else "No QR code found in the uploaded PDF."
                ),
                checks_performed=["file_validation", "qr_decoding"],
            )
        finally:
            doc.close()

    result = decode_and_verify_qr(file_bytes, key_manager)
    image_checks = ["file_validation", "qr_decoding"]
    comparisons: list[dict] = []
    discrepancies: list[dict] = []
    ocr_status = "NOT_RUN"
    if result.decoded:
        image_checks.append("ed25519_signature_verification")
        if result.signature_valid and result.certificate_data:
            extracted_text, ocr_status, extract_checks = _run_yakub_text_extraction(
                file_bytes=file_bytes,
                document_id=result.document_id or "unknown",
                filename=filename or "document.png",
                ext=ext,
            )
            image_checks.extend(extract_checks)
            if extracted_text and extracted_text.strip():
                comparisons, discrepancies = _compare_pdf_text_with_payload(
                    extracted_text, result.certificate_data
                )
                image_checks.append("field_comparison")
    return _build_verify_response(
        decoded=result.decoded,
        signature_valid=result.signature_valid,
        document_id=result.document_id,
        key_id=result.key_id,
        message=result.verification_message,
        signed_payload=(
            result.certificate_data.model_dump(mode="json")
            if result.certificate_data
            else None
        ),
        field_comparisons=comparisons,
        discrepancies=discrepancies,
        checks_performed=image_checks,
        ocr_status=ocr_status,
    )
