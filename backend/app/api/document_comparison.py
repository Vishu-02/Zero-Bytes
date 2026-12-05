"""FastAPI endpoints for Phase 3 text extraction and document comparison."""

from __future__ import annotations

import logging
from pathlib import Path

from fastapi import APIRouter, Query, status

from app.schemas.comparison import (
    DocumentComparisonRequest,
    DocumentComparisonResponse,
    TextExtractionResponse,
)
from app.schemas.document import StoredDocumentInfo
from app.services.comparison_service import compare_extracted_documents
from app.services.file_validator import UploadValidationError
from app.services.hash_service import HashStore, get_upload_storage_dir
from app.services.text_extraction_service import extract_document_text

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/documents", tags=["comparison"])


def _load_stored_document_bytes(document_id: str, hash_store: HashStore) -> tuple[StoredDocumentInfo, bytes]:
    """Resolve a stored document record and read its bytes in read-only mode."""
    record = hash_store.get_by_document_id(document_id)
    if record is None:
        raise UploadValidationError(
            f"Document '{document_id}' was not found.",
            status_code=404,
            code="DOCUMENT_NOT_FOUND",
            details={"document_id": document_id},
        )

    storage_dir = get_upload_storage_dir().resolve()
    file_path = (storage_dir / Path(record.stored_filename).name).resolve()
    if file_path.parent != storage_dir or not file_path.is_file():
        raise UploadValidationError(
            f"Stored file for document '{document_id}' is missing on disk.",
            status_code=404,
            code="DOCUMENT_FILE_MISSING",
            details={"document_id": document_id},
        )

    return record, file_path.read_bytes()


@router.get(
    "/{document_id}/extract",
    response_model=TextExtractionResponse,
    status_code=status.HTTP_200_OK,
    summary="Extract text, blocks, and normalized text from a previously uploaded document",
)
async def extract_document(
    document_id: str,
    fix_ocr_noise: bool = Query(default=True, description="Apply careful OCR punctuation normalization."),
) -> TextExtractionResponse:
    """Extract original and normalized text for a stored document."""
    hash_store = HashStore()
    record, raw_bytes = _load_stored_document_bytes(document_id, hash_store)
    result = extract_document_text(
        raw_bytes,
        document_id=record.document_id,
        filename=record.filename,
        file_type=record.file_type,
        fix_ocr_noise=fix_ocr_noise,
    )
    logger.info(
        "Extracted text for document_id=%s method=%s pages=%d",
        record.document_id,
        result.extraction_method,
        result.page_count,
    )
    return result


@router.post(
    "/compare",
    response_model=DocumentComparisonResponse,
    status_code=status.HTTP_200_OK,
    summary="Compare an original reference document against a suspected document",
)
async def compare_documents(
    payload: DocumentComparisonRequest,
) -> DocumentComparisonResponse:
    """Validate both document IDs, extract text from both, and return structured comparison."""
    hash_store = HashStore()
    orig_record, orig_bytes = _load_stored_document_bytes(payload.original_document_id, hash_store)
    susp_record, susp_bytes = _load_stored_document_bytes(payload.suspected_document_id, hash_store)

    orig_extracted = extract_document_text(
        orig_bytes,
        document_id=orig_record.document_id,
        filename=orig_record.filename,
        file_type=orig_record.file_type,
        fix_ocr_noise=payload.normalize_for_ocr_noise,
    )
    susp_extracted = extract_document_text(
        susp_bytes,
        document_id=susp_record.document_id,
        filename=susp_record.filename,
        file_type=susp_record.file_type,
        fix_ocr_noise=payload.normalize_for_ocr_noise,
    )

    comparison = compare_extracted_documents(orig_extracted, susp_extracted)
    logger.info(
        "Compared original=%s suspected=%s status=%s similarity=%.4f",
        orig_record.document_id,
        susp_record.document_id,
        comparison.overall_status.value,
        comparison.similarity_ratio,
    )
    return comparison
