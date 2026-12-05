"""FastAPI endpoints for certificate issuance (/documents/issue) and full verification (/documents/verify)."""

from __future__ import annotations

import base64
import difflib
import io
import json
import logging
import uuid
from typing import Optional

from fastapi import APIRouter, File, Query, UploadFile, status
from PIL import Image

from app.crypto.ed25519_service import verify_signed_envelope
from app.document_processing import DocumentType, process_image_bytes, process_pdf_bytes
from app.issuance.certificate_service import IssuedCertificateStore, issue_signed_certificate
from app.schemas.certificates import (
    AnnotatedPreview,
    CanonicalCertificatePayload,
    Discrepancy,
    FieldComparison,
    ForensicReportSummary,
    IssueCertificateRequest,
    IssueCertificateResponse,
    OverallVerificationStatus,
    QrCheck,
    QrCheckStatus,
    SignatureCheck,
    SignatureCheckStatus,
    VerifyDocumentResponse,
)
from app.schemas.codes import CodeKind
from app.schemas.comparison import BoundingBox
from app.schemas.document import SupportedFileType
from app.schemas.forensic_report import AnalysisStatus, UnifiedForensicReport
from app.services.code_detection_service import scan_document_codes
from app.services.file_validator import UploadValidationError, validate_uploaded_document
from app.services.forensic_engine_service import run_combined_forensic_analysis
from app.services.hash_service import HashStore, compute_sha256, store_uploaded_bytes_safely
from app.services.text_extraction_service import extract_document_text
from app.services.text_normalization_service import normalize_text

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/documents", tags=["certificates"])

_VERIFIED_FIELDS = (
    "certificate_id",
    "recipient_name",
    "student_id",
    "institution_name",
    "program_name",
    "degree_or_credential",
    "grade_or_score",
    "issue_date",
)


def _render_first_page_preview(data: bytes, file_type: SupportedFileType) -> Optional[AnnotatedPreview]:
    try:
        if file_type == SupportedFileType.PDF:
            pages, _ = process_pdf_bytes(data, dpi=150)
            rgb = pages[0].rgb_image if pages else None
        else:
            rgb, _, _ = process_image_bytes(data, DocumentType(file_type.value))
        if rgb is None:
            return None
        h, w = rgb.shape[:2]
        buf = io.BytesIO()
        Image.fromarray(rgb).save(buf, format="PNG")
        return AnnotatedPreview(
            mime_type="image/png",
            width=w,
            height=h,
            image_base64=base64.b64encode(buf.getvalue()).decode("ascii"),
        )
    except Exception:
        return None


def _compare_signed_fields_against_visible_text(
    signed_payload: CanonicalCertificatePayload,
    extracted_norm_text: str,
    extracted_raw_lines: list[str],
    block_bboxes: list[tuple[str, Optional[BoundingBox], Optional[float]]],
) -> tuple[list[FieldComparison], list[Discrepancy]]:
    comparisons: list[FieldComparison] = []
    discrepancies: list[Discrepancy] = []

    for field in _VERIFIED_FIELDS:
        signed_val = str(getattr(signed_payload, field))
        signed_norm = normalize_text(signed_val)
        matched = bool(signed_norm and signed_norm in extracted_norm_text)

        extracted_val: Optional[str] = signed_val if matched else None
        best_sim = 1.0 if matched else 0.0
        best_bbox: Optional[BoundingBox] = None
        best_conf = 1.0

        # Find best matching block for bounding box & confidence
        for b_text, b_box, b_conf in block_bboxes:
            b_norm = normalize_text(b_text)
            if signed_norm and signed_norm in b_norm:
                best_bbox = b_box
                best_conf = b_conf if b_conf is not None else 1.0
                break

        if not matched:
            for line in extracted_raw_lines:
                line_norm = normalize_text(line)
                # Check if line carries the field label
                label_hint = field.replace("_", " ").split()[0]
                sim = difflib.SequenceMatcher(None, signed_norm, line_norm).ratio()
                if label_hint in line_norm and ":" in line:
                    candidate = line.split(":", 1)[1].strip()
                    cand_sim = difflib.SequenceMatcher(
                        None, signed_norm, normalize_text(candidate)
                    ).ratio()
                    if cand_sim > best_sim:
                        best_sim = cand_sim
                        extracted_val = candidate
                elif sim > best_sim:
                    best_sim = sim
                    extracted_val = line.strip()

            discrepancies.append(
                Discrepancy(
                    code="OCR_CONTENT_MISMATCH",
                    severity="high",
                    field=field,
                    description=(
                        f"Visible document text ({extracted_val!r}) does not match "
                        f"signed payload value ({signed_val!r}) for '{field}'."
                    ),
                    bounding_box=best_bbox,
                )
            )

        comparisons.append(
            FieldComparison(
                field=field,
                signed_value=signed_val,
                extracted_value=extracted_val,
                match=matched,
                similarity=round(best_sim, 4),
                ocr_confidence=round(best_conf, 4),
                bounding_box=best_bbox,
            )
        )

    return comparisons, discrepancies


@router.post(
    "/issue",
    response_model=IssueCertificateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Issue a cryptographically signed Ed25519 PDF certificate with embedded QR",
)
async def issue_document(request: IssueCertificateRequest) -> IssueCertificateResponse:
    """Create canonical payload, sign with Ed25519, embed QR, store trusted record, and return PDF."""
    return issue_signed_certificate(request)


@router.post(
    "/verify",
    response_model=VerifyDocumentResponse,
    status_code=status.HTTP_200_OK,
    summary="Verify a certificate PDF/image using Ed25519 QR verification + Phase 1–7 forensics",
)
async def verify_document(
    file: UploadFile = File(...),
    reference_certificate_id: Optional[str] = Query(
        default=None,
        description="Optional certificate_id override to resolve trusted reference record.",
    ),
) -> VerifyDocumentResponse:
    """End-to-end certificate verification combining cryptography and Phase 1–7 forensics."""
    data = await file.read()
    validated = validate_uploaded_document(
        data,
        file.filename or "unnamed_certificate",
        content_type=file.content_type,
    )
    if validated.file_type == SupportedFileType.TXT:
        raise UploadValidationError(
            "Certificate verification requires a PDF, PNG, or JPG/JPEG file.",
            status_code=400,
            code="INVALID_FILE_TYPE",
        )

    verification_id = f"ver_{uuid.uuid4().hex[:12]}"
    sub_doc_id = f"doc_{uuid.uuid4().hex[:12]}"
    sha256_hex = compute_sha256(data)
    stored_filename = store_uploaded_bytes_safely(data, validated.file_type)
    hash_store = HashStore()
    hash_store.save_record(
        document_id=sub_doc_id,
        filename=validated.sanitized_filename,
        file_type=validated.file_type,
        mime_type=validated.mime_type,
        file_size_bytes=validated.file_size_bytes,
        sha256=sha256_hex,
        stored_filename=stored_filename,
    )

    checks_performed = ["file_validation", "sha256_hashing", "qr_decoding"]
    preview = _render_first_page_preview(data, validated.file_type)

    # 1. Phase 4 QR scan (OCR-independent)
    code_scan = scan_document_codes(
        data,
        document_id=sub_doc_id,
        filename=validated.sanitized_filename,
        file_type=validated.file_type,
    )
    qr_codes = [c for c in code_scan.codes if c.code_kind == CodeKind.QR_CODE]

    if not qr_codes:
        return VerifyDocumentResponse(
            verification_id=verification_id,
            overall_status=OverallVerificationStatus.QR_UNREADABLE,
            qr_check=QrCheck(
                status=QrCheckStatus.MISSING,
                message="No QR code was located in the uploaded certificate.",
            ),
            signature_check=SignatureCheck(
                status=SignatureCheckStatus.NOT_CHECKED,
                signature_valid=False,
                message="Signature was not checked because no QR code was found.",
            ),
            annotated_preview=preview,
            forensic_report=ForensicReportSummary(
                verdict_label="QR Code Missing — Unverifiable",
                summary="No embedded QR code was found, so cryptographic signature verification could not proceed.",
                disclaimer="Absence of a QR code does not prove forgery; the file may be cropped or non-DocuProof.",
                checks_performed=checks_performed,
            ),
        )

    readable_qrs = [q for q in qr_codes if q.readable and q.payload]
    if not readable_qrs:
        return VerifyDocumentResponse(
            verification_id=verification_id,
            overall_status=OverallVerificationStatus.QR_UNREADABLE,
            qr_check=QrCheck(
                status=QrCheckStatus.UNREADABLE,
                message="A QR code pattern was detected, but its payload could not be decoded.",
            ),
            signature_check=SignatureCheck(
                status=SignatureCheckStatus.NOT_CHECKED,
                signature_valid=False,
                message="Signature was not checked because the QR payload was unreadable.",
            ),
            annotated_preview=preview,
            forensic_report=ForensicReportSummary(
                verdict_label="QR Code Unreadable",
                summary="The embedded QR code could not be decoded due to damage or low resolution.",
                disclaimer="An unreadable QR code is not standalone proof of forgery.",
                checks_performed=checks_performed,
            ),
        )

    try:
        envelope = json.loads(readable_qrs[0].payload or "")
        if not isinstance(envelope, dict) or "payload" not in envelope:
            raise ValueError("Missing envelope payload")
    except Exception:
        return VerifyDocumentResponse(
            verification_id=verification_id,
            overall_status=OverallVerificationStatus.QR_UNREADABLE,
            qr_check=QrCheck(
                status=QrCheckStatus.MALFORMED_PAYLOAD,
                message="Decoded QR code does not contain a valid DocuProof JSON envelope.",
            ),
            signature_check=SignatureCheck(
                status=SignatureCheckStatus.NOT_CHECKED,
                signature_valid=False,
                message="Signature was not checked because the QR payload is malformed.",
            ),
            annotated_preview=preview,
            forensic_report=ForensicReportSummary(
                verdict_label="Malformed QR Payload",
                summary="The QR code payload is not a valid DocuProof signed envelope.",
                disclaimer="Malformed QR payloads cannot be cryptographically verified.",
                checks_performed=checks_performed,
            ),
        )

    qr_check = QrCheck(
        status=QrCheckStatus.DECODED,
        message="QR code successfully located and decoded.",
    )

    # 2. Ed25519 Signature Verification BEFORE trusting any payload values
    checks_performed.append("ed25519_signature_verification")
    sig_check = verify_signed_envelope(envelope)
    if not sig_check.signature_valid:
        return VerifyDocumentResponse(
            verification_id=verification_id,
            overall_status=OverallVerificationStatus.SIGNATURE_INVALID,
            qr_check=qr_check,
            signature_check=sig_check,
            annotated_preview=preview,
            forensic_report=ForensicReportSummary(
                verdict_label="Invalid Cryptographic Signature",
                summary=sig_check.message,
                disclaimer="Payload values from an unverified signature are untrusted and not displayed as authentic.",
                checks_performed=checks_performed,
            ),
        )

    signed_payload = CanonicalCertificatePayload(**envelope["payload"])

    # 3. Resolve trusted reference record by certificate_id and run Phase 1–7 forensics
    lookup_cert_id = reference_certificate_id or signed_payload.certificate_id
    trusted_record = IssuedCertificateStore().get_by_certificate_id(lookup_cert_id)
    combined_report: Optional[UnifiedForensicReport] = None
    if trusted_record is not None:
        checks_performed.append("combined_forensics_phases_1_to_7")
        combined_report = run_combined_forensic_analysis(
            submitted_document_id=sub_doc_id,
            reference_document_id=trusted_record["document_id"],
            include_visual_artifacts=True,
            dpi=150,
            hash_store=hash_store,
        )
        # Use highlighted visual artifact if available
        vis_summary = combined_report.module_summaries.get("phase5_visual_forensics", {})
        artifacts = vis_summary.get("page_artifacts") or []
        if artifacts and artifacts[0].get("highlighted_image_base64"):
            preview = AnnotatedPreview(
                mime_type="image/png",
                width=artifacts[0]["width"],
                height=artifacts[0]["height"],
                image_base64=artifacts[0]["highlighted_image_base64"],
            )

    # 4. Visible text extraction and field-by-field comparison against signed payload
    checks_performed.append("visible_text_extraction_and_field_comparison")
    field_comparisons: list[FieldComparison] = []
    discrepancies: list[Discrepancy] = []
    extraction_incomplete = False

    try:
        extracted = extract_document_text(
            data,
            document_id=sub_doc_id,
            filename=validated.sanitized_filename,
            file_type=validated.file_type,
        )
        if extracted.warnings:
            extraction_incomplete = True
        block_bboxes = [
            (b.text, b.bounding_box, b.confidence)
            for p in extracted.pages
            for b in p.blocks
        ]
        raw_lines = [line for line in extracted.original_text.splitlines() if line.strip()]
        field_comparisons, discrepancies = _compare_signed_fields_against_visible_text(
            signed_payload,
            extracted.normalized_text,
            raw_lines,
            block_bboxes,
        )
    except UploadValidationError as exc:
        extraction_incomplete = True
        discrepancies.append(
            Discrepancy(
                code=exc.code,
                severity="medium",
                description=f"Visible text extraction incomplete: {exc.message}",
            )
        )

    # Collect visual anomalies from combined report if present
    visual_anomalies = []
    if combined_report is not None:
        for f in combined_report.findings:
            if f.source_module in ("phase5_visual_forensics", "phase6_pdf_forensics"):
                if f.category != "harmless_noise":
                    visual_anomalies.append(
                        {
                            "code": f.category.upper(),
                            "severity": f.severity.value,
                            "description": f.description,
                            "bounding_box": f.bounding_box,
                        }
                    )

    if any(d.code == "OCR_CONTENT_MISMATCH" for d in discrepancies):
        overall_status = OverallVerificationStatus.DISCREPANCY_DETECTED
        verdict_label = "Discrepancy Detected — Manual Review Required"
        summary = (
            "The QR code carries a valid Ed25519 signature, confirming the signed payload is authentic. "
            "However, visible document text contradicts one or more signed certificate fields."
        )
    elif extraction_incomplete or visual_anomalies or (
        combined_report is not None
        and combined_report.analysis_status == AnalysisStatus.SUSPICIOUS_ANOMALIES
    ):
        overall_status = OverallVerificationStatus.VISUAL_ANOMALY_REVIEW
        verdict_label = "Visual or Extraction Review Required"
        summary = (
            "Ed25519 signature is valid, but visual/structural anomalies or incomplete OCR "
            "extraction require human review."
        )
    else:
        overall_status = OverallVerificationStatus.VERIFIED
        verdict_label = "Verified Authentic"
        summary = (
            "Ed25519 signature verified against trusted issuer public key and all signed "
            "certificate fields match visible document content."
        )

    return VerifyDocumentResponse(
        verification_id=verification_id,
        overall_status=overall_status,
        qr_check=qr_check,
        signature_check=sig_check,
        signed_payload=signed_payload,
        field_comparisons=field_comparisons,
        discrepancies=discrepancies,
        visual_anomalies=visual_anomalies,  # type: ignore[arg-type]
        annotated_preview=preview,
        forensic_report=ForensicReportSummary(
            verdict_label=verdict_label,
            summary=summary,
            disclaimer=(
                "Cryptographic signature verification proves QR payload integrity; OCR and visual "
                "forensic detections are indicators for human review and do not independently prove forgery."
            ),
            checks_performed=checks_performed,
        ),
        combined_forensics=combined_report,
    )
