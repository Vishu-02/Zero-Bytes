"""FastAPI endpoints for secure document upload, SHA-256 integrity, and metadata."""

from __future__ import annotations

import logging
import uuid
from typing import Optional

from fastapi import APIRouter, File, Query, UploadFile, status

from app.schemas.document import (
    DocumentUploadResponse,
    HashComparisonResponse,
    StoredDocumentInfo,
)
from app.services.file_validator import UploadValidationError, validate_uploaded_document
from app.services.hash_service import (
    HashStore,
    compute_sha256,
    store_uploaded_bytes_safely,
)
from app.services.integrity_service import compare_document_integrity
from app.services.metadata_service import extract_metadata

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/documents", tags=["documents"])


def get_hash_store() -> HashStore:
    """Instantiate the SQLite hash registry using configured environment path."""
    return HashStore()


@router.post(
    "/upload",
    response_model=DocumentUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a PDF, PNG, JPG/JPEG, or TXT document for integrity and metadata analysis",
)
async def upload_document(
    file: UploadFile = File(...),
) -> DocumentUploadResponse:
    """Validate an uploaded document, store it safely, record its SHA-256, and extract metadata."""
    data = await file.read()
    validated = validate_uploaded_document(
        data,
        file.filename or "unnamed_document",
        content_type=file.content_type,
    )

    document_id = f"doc_{uuid.uuid4().hex[:12]}"
    sha256_hex = compute_sha256(data)
    stored_filename = store_uploaded_bytes_safely(data, validated.file_type)
    metadata = extract_metadata(data, validated.file_type)

    hash_store = get_hash_store()
    record = hash_store.save_record(
        document_id=document_id,
        filename=validated.sanitized_filename,
        file_type=validated.file_type,
        mime_type=validated.mime_type,
        file_size_bytes=validated.file_size_bytes,
        sha256=sha256_hex,
        stored_filename=stored_filename,
    )

    logger.info(
        "Stored uploaded document_id=%s type=%s size=%d sha256=%s",
        record.document_id,
        record.file_type.value,
        record.file_size_bytes,
        record.sha256,
    )

    return DocumentUploadResponse(
        document_id=record.document_id,
        filename=record.filename,
        file_type=record.file_type,
        mime_type=record.mime_type,
        file_size_bytes=record.file_size_bytes,
        sha256=record.sha256,
        stored_filename=record.stored_filename,
        uploaded_at=record.uploaded_at,
        metadata=metadata,
    )


@router.post(
    "/integrity/check",
    response_model=HashComparisonResponse,
    status_code=status.HTTP_200_OK,
    summary="Compare a re-uploaded document's SHA-256 against stored document hashes",
)
async def check_document_integrity(
    file: UploadFile = File(...),
    document_id: Optional[str] = Query(
        default=None,
        description="Optional stored document_id to compare against.",
    ),
) -> HashComparisonResponse:
    """Check whether an uploaded file is byte-for-byte identical to a previously stored hash."""
    data = await file.read()
    validated = validate_uploaded_document(
        data,
        file.filename or "unnamed_document",
        content_type=file.content_type,
    )

    hash_store = get_hash_store()
    return compare_document_integrity(
        data,
        validated.sanitized_filename,
        hash_store=hash_store,
        target_document_id=document_id,
    )


@router.get(
    "/{document_id}",
    response_model=StoredDocumentInfo,
    status_code=status.HTTP_200_OK,
    summary="Retrieve stored document metadata and SHA-256 hash by document_id",
)
async def get_document_record(document_id: str) -> StoredDocumentInfo:
    """Fetch a stored document integrity record by its unique document_id."""
    hash_store = get_hash_store()
    record = hash_store.get_by_document_id(document_id)
    if record is None:
        raise UploadValidationError(
            f"Document '{document_id}' was not found.",
            status_code=404,
            code="DOCUMENT_NOT_FOUND",
        )
    return record
