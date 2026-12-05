"""FastAPI endpoint for Phase 5 image and visual forensics comparison."""

from __future__ import annotations

import logging

from fastapi import APIRouter, status

from app.api.document_comparison import _load_stored_document_bytes
from app.schemas.visual_forensics import VisualForensicsRequest, VisualForensicsResponse
from app.services.hash_service import HashStore
from app.services.visual_forensics_service import run_visual_forensics_comparison

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/documents", tags=["visual-forensics"])


@router.post(
    "/visual-forensics/compare",
    response_model=VisualForensicsResponse,
    status_code=status.HTTP_200_OK,
    summary="Perform pixel-level, copy-move, splicing, and text-region visual forensics",
)
async def compare_visual_forensics(
    payload: VisualForensicsRequest,
) -> VisualForensicsResponse:
    """Compare a suspected document visually against its trusted original document."""
    hash_store = HashStore()
    orig_record, orig_bytes = _load_stored_document_bytes(payload.original_document_id, hash_store)
    susp_record, susp_bytes = _load_stored_document_bytes(payload.suspected_document_id, hash_store)

    result = run_visual_forensics_comparison(
        orig_bytes,
        susp_bytes,
        original_document_id=orig_record.document_id,
        original_filename=orig_record.filename,
        original_type=orig_record.file_type,
        suspected_document_id=susp_record.document_id,
        suspected_filename=susp_record.filename,
        suspected_type=susp_record.file_type,
        include_heatmaps=payload.include_heatmaps,
        include_highlighted_images=payload.include_highlighted_images,
        dpi=payload.dpi,
    )
    logger.info(
        "Visual forensics original=%s suspected=%s status=%s findings=%d",
        orig_record.document_id,
        susp_record.document_id,
        result.overall_status,
        len(result.findings),
    )
    return result
