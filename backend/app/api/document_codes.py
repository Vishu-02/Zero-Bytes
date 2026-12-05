"""FastAPI endpoints for Phase 4 QR code and barcode detection and comparison."""

from __future__ import annotations

import logging

from fastapi import APIRouter, status

from app.api.document_comparison import _load_stored_document_bytes
from app.schemas.codes import (
    CodeComparisonRequest,
    CodeComparisonResponse,
    CodeScanResponse,
)
from app.services.code_comparison_service import compare_document_codes
from app.services.code_detection_service import scan_document_codes
from app.services.hash_service import HashStore

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/documents", tags=["codes"])


@router.get(
    "/{document_id}/codes",
    response_model=CodeScanResponse,
    status_code=status.HTTP_200_OK,
    summary="Detect and decode QR codes and barcodes in a stored document (OCR-independent)",
)
async def scan_codes(document_id: str) -> CodeScanResponse:
    """Scan all pages of a stored PDF, PNG, or JPG document for QR codes and barcodes."""
    hash_store = HashStore()
    record, raw_bytes = _load_stored_document_bytes(document_id, hash_store)
    result = scan_document_codes(
        raw_bytes,
        document_id=record.document_id,
        filename=record.filename,
        file_type=record.file_type,
    )
    logger.info(
        "Scanned codes for document_id=%s qr=%d barcode=%d unreadable=%d",
        record.document_id,
        result.qr_count,
        result.barcode_count,
        result.unreadable_count,
    )
    return result


@router.post(
    "/codes/compare",
    response_model=CodeComparisonResponse,
    status_code=status.HTTP_200_OK,
    summary="Compare QR codes and barcodes between an original and suspected document",
)
async def compare_codes(payload: CodeComparisonRequest) -> CodeComparisonResponse:
    """Scan both documents independently of OCR and compare detected QR/barcodes."""
    hash_store = HashStore()
    orig_record, orig_bytes = _load_stored_document_bytes(payload.original_document_id, hash_store)
    susp_record, susp_bytes = _load_stored_document_bytes(payload.suspected_document_id, hash_store)

    orig_scan = scan_document_codes(
        orig_bytes,
        document_id=orig_record.document_id,
        filename=orig_record.filename,
        file_type=orig_record.file_type,
    )
    susp_scan = scan_document_codes(
        susp_bytes,
        document_id=susp_record.document_id,
        filename=susp_record.filename,
        file_type=susp_record.file_type,
    )
    return compare_document_codes(orig_scan, susp_scan)
