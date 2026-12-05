"""FastAPI endpoints for Phase 6 PDF structural forensics."""

from __future__ import annotations

import logging

from fastapi import APIRouter, status

from app.api.document_comparison import _load_stored_document_bytes
from app.schemas.document import SupportedFileType
from app.schemas.pdf_forensics import (
    PdfSingleInspection,
    PdfStructuralComparisonRequest,
    PdfStructuralComparisonResponse,
)
from app.services.file_validator import UploadValidationError
from app.services.hash_service import HashStore
from app.services.pdf_forensics_service import compare_pdf_structures, inspect_pdf_structure

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/documents", tags=["pdf-forensics"])


def _require_pdf(file_type: SupportedFileType, document_id: str) -> None:
    if file_type != SupportedFileType.PDF:
        raise UploadValidationError(
            f"PDF structural forensics requires a PDF document; '{document_id}' is '{file_type.value}'.",
            status_code=400,
            code="INVALID_FILE_TYPE",
        )


@router.get(
    "/{document_id}/pdf-forensics",
    response_model=PdfSingleInspection,
    status_code=status.HTTP_200_OK,
    summary="Inspect internal PDF metadata, fonts, embedded images, objects, and incremental updates",
)
async def inspect_pdf_forensics(document_id: str) -> PdfSingleInspection:
    """Inspect the internal structure of a stored PDF document."""
    hash_store = HashStore()
    record, raw_bytes = _load_stored_document_bytes(document_id, hash_store)
    _require_pdf(record.file_type, record.document_id)
    return inspect_pdf_structure(
        raw_bytes,
        document_id=record.document_id,
        filename=record.filename,
    )


@router.post(
    "/pdf-forensics/compare",
    response_model=PdfStructuralComparisonResponse,
    status_code=status.HTTP_200_OK,
    summary="Compare internal PDF structures against a trusted reference PDF",
)
async def compare_pdf_forensics(
    payload: PdfStructuralComparisonRequest,
) -> PdfStructuralComparisonResponse:
    """Compare metadata, fonts, embedded images, objects, pages, and revisions of two PDFs."""
    hash_store = HashStore()
    orig_record, orig_bytes = _load_stored_document_bytes(payload.original_document_id, hash_store)
    susp_record, susp_bytes = _load_stored_document_bytes(payload.suspected_document_id, hash_store)
    _require_pdf(orig_record.file_type, orig_record.document_id)
    _require_pdf(susp_record.file_type, susp_record.document_id)

    result = compare_pdf_structures(
        orig_bytes,
        susp_bytes,
        original_document_id=orig_record.document_id,
        original_filename=orig_record.filename,
        suspected_document_id=susp_record.document_id,
        suspected_filename=susp_record.filename,
    )
    logger.info(
        "PDF forensics original=%s suspected=%s status=%s findings=%d",
        orig_record.document_id,
        susp_record.document_id,
        result.overall_status,
        len(result.findings),
    )
    return result
