"""FastAPI endpoint for Phase 7 central combined forensic analysis."""

from __future__ import annotations

import logging

from fastapi import APIRouter, status

from app.schemas.forensic_report import ForensicAnalysisRequest, UnifiedForensicReport
from app.services.forensic_engine_service import run_combined_forensic_analysis

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/forensics", tags=["forensics"])


@router.post(
    "/analyze",
    response_model=UnifiedForensicReport,
    status_code=status.HTTP_200_OK,
    summary="Run combined Phase 1–6 forensic analysis and unified risk assessment",
)
async def analyze_document_forensics(
    payload: ForensicAnalysisRequest,
) -> UnifiedForensicReport:
    """Compare a submitted document against its trusted reference across all forensic modules."""
    report = run_combined_forensic_analysis(
        submitted_document_id=payload.submitted_document_id,
        reference_document_id=payload.reference_document_id,
        include_visual_artifacts=payload.include_visual_artifacts,
        dpi=payload.dpi,
        custom_weights=payload.risk_weights,
    )
    logger.info(
        "Unified forensic report_id=%s status=%s risk=%d (%s) findings=%d",
        report.report_id,
        report.analysis_status.value,
        report.risk_assessment.risk_score,
        report.risk_assessment.risk_classification.value,
        len(report.findings),
    )
    return report
