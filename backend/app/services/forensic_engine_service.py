"""Phase 7 central combined forensic engine orchestrating Phases 1–6."""

from __future__ import annotations

import uuid
from pathlib import Path
from typing import Any, Optional

from app.schemas.codes import CodeComparisonResponse, CodeScanResponse
from app.schemas.comparison import DocumentComparisonResponse, TextExtractionResponse
from app.schemas.document import StoredDocumentInfo, SupportedFileType
from app.schemas.forensic_report import (
    AnalysisStatus,
    UnifiedFinding,
    UnifiedForensicReport,
)
from app.schemas.pdf_forensics import PdfFindingCategory, PdfStructuralComparisonResponse
from app.schemas.visual_forensics import (
    SeverityLevel,
    VisualFindingType,
    VisualForensicsResponse,
)
from app.services.code_comparison_service import compare_document_codes
from app.services.code_detection_service import scan_document_codes
from app.services.comparison_service import compare_extracted_documents
from app.services.file_validator import UploadValidationError
from app.services.hash_service import HashStore, get_upload_storage_dir
from app.services.integrity_service import compare_document_integrity
from app.services.pdf_forensics_service import compare_pdf_structures, inspect_pdf_structure
from app.services.risk_assessment_service import assess_risk
from app.services.text_extraction_service import extract_document_text
from app.services.visual_forensics_service import run_visual_forensics_comparison


def _try_load_document(
    document_id: str,
    hash_store: HashStore,
) -> Optional[tuple[StoredDocumentInfo, bytes]]:
    """Load a stored document record and raw bytes read-only, returning None if unavailable."""
    record = hash_store.get_by_document_id(document_id)
    if record is None:
        return None
    storage_dir = get_upload_storage_dir().resolve()
    file_path = (storage_dir / Path(record.stored_filename).name).resolve()
    if file_path.parent != storage_dir or not file_path.is_file():
        return None
    return record, file_path.read_bytes()


def _next_id(counter: list[int]) -> str:
    counter[0] += 1
    return f"FND-{counter[0]:03d}"


def run_combined_forensic_analysis(
    *,
    submitted_document_id: str,
    reference_document_id: Optional[str] = None,
    include_visual_artifacts: bool = False,
    dpi: int = 200,
    custom_weights: Optional[dict[str, float]] = None,
    hash_store: Optional[HashStore] = None,
) -> UnifiedForensicReport:
    """Run Phases 2–6 forensic services and synthesize a unified report and risk score."""
    store = hash_store or HashStore()
    loaded_sub = _try_load_document(submitted_document_id, store)
    if loaded_sub is None:
        raise UploadValidationError(
            f"Submitted document '{submitted_document_id}' was not found.",
            status_code=404,
            code="DOCUMENT_NOT_FOUND",
            details={"document_id": submitted_document_id},
        )
    sub_record, sub_bytes = loaded_sub

    loaded_ref: Optional[tuple[StoredDocumentInfo, bytes]] = None
    if reference_document_id:
        loaded_ref = _try_load_document(reference_document_id, store)

    findings: list[UnifiedFinding] = []
    limitations: list[str] = []
    module_summaries: dict[str, Any] = {}
    f_counter = [0]
    ocr_incomplete = False

    # ------------------------------------------------------------------
    # Single-document fallback when trusted reference is unavailable
    # ------------------------------------------------------------------
    if loaded_ref is None:
        limitations.append(
            "Trusted reference document is unavailable; comparative verification could not be performed."
        )
        # Run Phase 3 extraction (best effort), Phase 4 code scan, and Phase 6 PDF inspection
        try:
            sub_ext = extract_document_text(
                sub_bytes,
                document_id=sub_record.document_id,
                filename=sub_record.filename,
                file_type=sub_record.file_type,
            )
            module_summaries["phase3_extraction"] = {
                "extraction_method": sub_ext.extraction_method,
                "has_extractable_text": sub_ext.has_extractable_text,
                "page_count": sub_ext.page_count,
            }
            if sub_ext.warnings:
                limitations.extend(sub_ext.warnings)
        except UploadValidationError as exc:
            limitations.append(f"Text extraction incomplete: {exc.message}")

        sub_codes: CodeScanResponse = scan_document_codes(
            sub_bytes,
            document_id=sub_record.document_id,
            filename=sub_record.filename,
            file_type=sub_record.file_type,
        )
        module_summaries["phase4_codes"] = {
            "total_codes_detected": sub_codes.total_codes_detected,
            "qr_count": sub_codes.qr_count,
            "barcode_count": sub_codes.barcode_count,
        }
        if sub_record.file_type == SupportedFileType.PDF:
            pdf_info = inspect_pdf_structure(
                sub_bytes,
                document_id=sub_record.document_id,
                filename=sub_record.filename,
            )
            module_summaries["phase6_pdf_inspection"] = {
                "page_count": pdf_info.page_count,
                "has_incremental_updates": pdf_info.has_incremental_updates,
                "revision_count": pdf_info.revision_count,
            }
            if pdf_info.has_incremental_updates:
                findings.append(
                    UnifiedFinding(
                        finding_id=_next_id(f_counter),
                        category="incremental_update",
                        description=(
                            f"Submitted PDF contains {pdf_info.revision_count} %%EOF revisions "
                            "(incremental updates detected)."
                        ),
                        modified_value=f"{pdf_info.revision_count} revision(s)",
                        severity=SeverityLevel.MEDIUM,
                        confidence=0.9,
                        source_module="phase6_pdf_forensics",
                        dedup_key="incremental_update",
                    )
                )

        risk = assess_risk(findings, custom_weights=custom_weights, limitations=limitations)
        return UnifiedForensicReport(
            report_id=f"rpt_{uuid.uuid4().hex[:12]}",
            submitted_document_id=sub_record.document_id,
            reference_document_id=reference_document_id,
            analysis_status=AnalysisStatus.REFERENCE_UNAVAILABLE,
            risk_assessment=risk,
            findings=findings,
            module_summaries=module_summaries,
            limitations=limitations,
        )

    ref_record, ref_bytes = loaded_ref

    # ------------------------------------------------------------------
    # 1. Phase 2: SHA-256 Integrity Verification
    # ------------------------------------------------------------------
    integrity_res = compare_document_integrity(
        sub_bytes,
        sub_record.filename,
        hash_store=store,
        target_document_id=ref_record.document_id,
    )
    module_summaries["phase2_integrity"] = {
        "match_status": integrity_res.match_status.value,
        "is_exact_match": integrity_res.is_exact_match,
        "submitted_sha256": integrity_res.checked_sha256,
        "reference_sha256": integrity_res.stored_sha256,
    }
    if not integrity_res.is_exact_match:
        findings.append(
            UnifiedFinding(
                finding_id=_next_id(f_counter),
                category="file_integrity",
                description=(
                    "Submitted file SHA-256 differs from reference document "
                    "(byte-level difference only; does not independently prove forgery)."
                ),
                original_value=integrity_res.stored_sha256,
                modified_value=integrity_res.checked_sha256,
                severity=SeverityLevel.LOW,
                confidence=1.0,
                source_module="phase2_integrity",
                dedup_key="sha256_mismatch",
            )
        )

    # ------------------------------------------------------------------
    # 2. Phase 3: Text Extraction, Character Diffs & Formatting Comparison
    # ------------------------------------------------------------------
    sub_ext: Optional[TextExtractionResponse] = None
    ref_ext: Optional[TextExtractionResponse] = None
    text_cmp: Optional[DocumentComparisonResponse] = None
    try:
        ref_ext = extract_document_text(
            ref_bytes,
            document_id=ref_record.document_id,
            filename=ref_record.filename,
            file_type=ref_record.file_type,
        )
        sub_ext = extract_document_text(
            sub_bytes,
            document_id=sub_record.document_id,
            filename=sub_record.filename,
            file_type=sub_record.file_type,
        )
        if ref_ext.warnings or sub_ext.warnings:
            combined_w = list(dict.fromkeys(ref_ext.warnings + sub_ext.warnings))
            limitations.extend(combined_w)
            if any("unavailable" in w.lower() or "no extractable" in w.lower() for w in combined_w):
                ocr_incomplete = True

        text_cmp = compare_extracted_documents(ref_ext, sub_ext)
        module_summaries["phase3_text_comparison"] = {
            "overall_status": text_cmp.overall_status.value,
            "similarity_ratio": text_cmp.similarity_ratio,
            "has_exact_text_differences": text_cmp.has_exact_text_differences,
            "has_formatting_differences": text_cmp.has_formatting_differences,
            "changed_field_count": len(text_cmp.changed_fields),
        }

        for cf in text_cmp.changed_fields:
            findings.append(
                UnifiedFinding(
                    finding_id=_next_id(f_counter),
                    category="certificate_field_change",
                    description=f"Certificate field '{cf.field}' changed.",
                    original_value=cf.original_value,
                    modified_value=cf.suspected_value,
                    severity=SeverityLevel.HIGH,
                    confidence=cf.confidence,
                    source_module="phase3_text_comparison",
                    dedup_key=f"field:{cf.field}",
                )
            )

        for seg in text_cmp.added_text + text_cmp.removed_text + text_cmp.replaced_text:
            findings.append(
                UnifiedFinding(
                    finding_id=_next_id(f_counter),
                    category="text_change",
                    description=f"Text {seg.change_type} detected on line(s).",
                    original_value=seg.original_text,
                    modified_value=seg.suspected_text,
                    page=seg.page_hint,
                    severity=SeverityLevel.MEDIUM,
                    confidence=0.95,
                    source_module="phase3_text_comparison",
                    dedup_key=f"text:{seg.page_hint}:{seg.change_type}",
                )
            )

        for cd in text_cmp.character_diffs:
            is_ws_punct = cd.category in ("whitespace", "punctuation", "newline", "tab")
            findings.append(
                UnifiedFinding(
                    finding_id=_next_id(f_counter),
                    category="whitespace_or_punctuation" if is_ws_punct else "text_change",
                    description=(
                        f"Exact {cd.category} {cd.change_type} at line {cd.line_number}, col {cd.column_number}."
                    ),
                    original_value=repr(cd.original_chars),
                    modified_value=repr(cd.suspected_chars),
                    severity=SeverityLevel.LOW if is_ws_punct else SeverityLevel.MEDIUM,
                    confidence=1.0,
                    source_module="phase3_text_comparison",
                    dedup_key=f"char:{cd.category}:{cd.line_number}",
                )
            )

        for fd in text_cmp.formatting_diffs:
            findings.append(
                UnifiedFinding(
                    finding_id=_next_id(f_counter),
                    category="formatting_change",
                    description=(
                        f"Formatting change in '{fd.text}': {', '.join(fd.changed_attributes)}."
                    ),
                    original_value=(
                        f"font={fd.original_style.font_family}, size={fd.original_style.font_size}, "
                        f"color={fd.original_style.font_color}"
                    ),
                    modified_value=(
                        f"font={fd.suspected_style.font_family}, size={fd.suspected_style.font_size}, "
                        f"color={fd.suspected_style.font_color}"
                    ),
                    page=fd.page,
                    bounding_box=fd.suspected_style.bounding_box,
                    severity=SeverityLevel.MEDIUM,
                    confidence=0.92,
                    source_module="phase3_text_comparison",
                    dedup_key=f"fmt:{fd.page}:{fd.text[:24]}",
                )
            )
    except UploadValidationError as exc:
        ocr_incomplete = True
        limitations.append(f"Text/OCR comparison incomplete: {exc.message}")
        module_summaries["phase3_text_comparison"] = {
            "overall_status": "incomplete",
            "error_code": exc.code,
            "message": exc.message,
        }

    # ------------------------------------------------------------------
    # 3. Phase 4: QR Code and Barcode Detection & Comparison (OCR-independent)
    # ------------------------------------------------------------------
    ref_codes = scan_document_codes(
        ref_bytes,
        document_id=ref_record.document_id,
        filename=ref_record.filename,
        file_type=ref_record.file_type,
    )
    sub_codes = scan_document_codes(
        sub_bytes,
        document_id=sub_record.document_id,
        filename=sub_record.filename,
        file_type=sub_record.file_type,
    )
    code_cmp: CodeComparisonResponse = compare_document_codes(ref_codes, sub_codes)
    module_summaries["phase4_code_detection"] = {
        "overall_status": code_cmp.overall_status,
        "reference_code_count": code_cmp.original_code_count,
        "submitted_code_count": code_cmp.suspected_code_count,
        "difference_count": len(code_cmp.differences),
    }
    for cdiff in code_cmp.differences:
        ref_code = cdiff.original_code
        sub_code = cdiff.suspected_code
        target_code = sub_code or ref_code
        findings.append(
            UnifiedFinding(
                finding_id=_next_id(f_counter),
                category="code_change",
                description=cdiff.details,
                original_value=ref_code.payload if ref_code else None,
                modified_value=sub_code.payload if sub_code else None,
                page=target_code.page if target_code else None,
                bounding_box=target_code.bounding_box if target_code else None,
                severity=SeverityLevel.HIGH,
                confidence=0.96,
                source_module="phase4_code_detection",
                dedup_key=f"code:{cdiff.code_kind.value}:{target_code.page if target_code else 1}",
            )
        )

    # ------------------------------------------------------------------
    # 4. Phase 5: Image and Visual Forensics (PDF, PNG, JPG)
    # ------------------------------------------------------------------
    if ref_record.file_type != SupportedFileType.TXT and sub_record.file_type != SupportedFileType.TXT:
        visual_res: VisualForensicsResponse = run_visual_forensics_comparison(
            ref_bytes,
            sub_bytes,
            original_document_id=ref_record.document_id,
            original_filename=ref_record.filename,
            original_type=ref_record.file_type,
            suspected_document_id=sub_record.document_id,
            suspected_filename=sub_record.filename,
            suspected_type=sub_record.file_type,
            include_heatmaps=include_visual_artifacts,
            include_highlighted_images=include_visual_artifacts,
            dpi=dpi,
        )
        module_summaries["phase5_visual_forensics"] = {
            "overall_status": visual_res.overall_status,
            "pages_compared": visual_res.pages_compared,
            "finding_count": len(visual_res.findings),
            "page_artifacts": [a.model_dump() for a in visual_res.page_artifacts]
            if include_visual_artifacts
            else [],
        }
        for vf in visual_res.findings:
            if vf.difference_type == VisualFindingType.COMPRESSION_OR_RESIZE_NOISE:
                cat = "harmless_noise"
            elif vf.difference_type == VisualFindingType.COPY_MOVE_SUSPECT:
                cat = "copy_move"
            elif vf.difference_type == VisualFindingType.SPLICING_BOUNDARY_ANOMALY:
                cat = "image_splicing"
            elif vf.difference_type == VisualFindingType.FONT_COLOR_OR_ALIGNMENT_INCONSISTENCY:
                cat = "formatting_change"
            else:
                cat = "visual_tampering"

            findings.append(
                UnifiedFinding(
                    finding_id=_next_id(f_counter),
                    category=cat,
                    description=vf.description,
                    original_value=vf.original_region_ref,
                    modified_value=vf.modified_region_ref,
                    page=vf.page,
                    bounding_box=vf.bounding_box,
                    severity=vf.severity,
                    confidence=vf.confidence,
                    source_module="phase5_visual_forensics",
                    dedup_key=f"visual:{cat}:{vf.page}:{round(vf.bounding_box.x, 1)}:{round(vf.bounding_box.y, 1)}",
                )
            )
    else:
        module_summaries["phase5_visual_forensics"] = {
            "overall_status": "skipped_non_visual_document",
        }

    # ------------------------------------------------------------------
    # 5. Phase 6: PDF Structural Forensics (when both are PDFs)
    # ------------------------------------------------------------------
    if ref_record.file_type == SupportedFileType.PDF and sub_record.file_type == SupportedFileType.PDF:
        pdf_cmp: PdfStructuralComparisonResponse = compare_pdf_structures(
            ref_bytes,
            sub_bytes,
            original_document_id=ref_record.document_id,
            original_filename=ref_record.filename,
            suspected_document_id=sub_record.document_id,
            suspected_filename=sub_record.filename,
        )
        module_summaries["phase6_pdf_forensics"] = {
            "overall_status": pdf_cmp.overall_status,
            "finding_count": len(pdf_cmp.findings),
        }
        for pf in pdf_cmp.findings:
            if pf.category == PdfFindingCategory.METADATA_CHANGE:
                cat = "pdf_metadata"
            elif pf.category == PdfFindingCategory.FONT_CHANGE:
                cat = "pdf_font"
            elif pf.category == PdfFindingCategory.INCREMENTAL_UPDATE:
                cat = "incremental_update"
            elif pdf_cmp.overall_status == "harmless_reserialization":
                cat = "harmless_noise"
            else:
                cat = "pdf_structure"

            findings.append(
                UnifiedFinding(
                    finding_id=_next_id(f_counter),
                    category=cat,
                    description=pf.evidence,
                    original_value=pf.original_value,
                    modified_value=pf.modified_value,
                    page=pf.page,
                    severity=pf.severity,
                    confidence=pf.confidence,
                    source_module="phase6_pdf_forensics",
                    dedup_key=f"pdf:{cat}:{pf.page}:{pf.object_ref}",
                )
            )
    else:
        module_summaries["phase6_pdf_forensics"] = {
            "overall_status": "skipped_non_pdf_document",
        }

    # ------------------------------------------------------------------
    # Risk Assessment & Analysis Status
    # ------------------------------------------------------------------
    risk = assess_risk(findings, custom_weights=custom_weights, limitations=limitations)

    suspicious_categories = {
        "certificate_field_change",
        "code_change",
        "visual_tampering",
        "copy_move",
        "image_splicing",
        "incremental_update",
        "pdf_font",
    }
    has_suspicious = any(f.category in suspicious_categories for f in findings)

    if ocr_incomplete and not has_suspicious:
        analysis_status = AnalysisStatus.ANALYSIS_INCOMPLETE
    elif integrity_res.is_exact_match and risk.risk_score == 0 and not findings:
        analysis_status = AnalysisStatus.VERIFIED_MATCH
    elif has_suspicious or risk.risk_score >= 25:
        analysis_status = AnalysisStatus.SUSPICIOUS_ANOMALIES
    else:
        analysis_status = AnalysisStatus.DIFFERENCES_DETECTED

    return UnifiedForensicReport(
        report_id=f"rpt_{uuid.uuid4().hex[:12]}",
        submitted_document_id=sub_record.document_id,
        reference_document_id=ref_record.document_id,
        analysis_status=analysis_status,
        risk_assessment=risk,
        findings=findings,
        module_summaries=module_summaries,
        limitations=limitations,
    )
