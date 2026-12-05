"""SHA-256 byte-level file integrity comparison service."""

from __future__ import annotations

import hmac
from typing import Optional

from app.schemas.document import HashComparisonResponse, IntegrityMatchStatus
from app.services.hash_service import HashStore, compute_sha256


def compare_document_integrity(
    data: bytes,
    filename: str,
    *,
    hash_store: HashStore,
    target_document_id: Optional[str] = None,
) -> HashComparisonResponse:
    """Compare an uploaded file's SHA-256 hash against stored document hashes.

    Note: SHA-256 comparison establishes byte-for-byte equality against a previously
    stored hash only and does not prove document authenticity.
    """
    checked_sha256 = compute_sha256(data)

    if target_document_id:
        record = hash_store.get_by_document_id(target_document_id)
        if record is None:
            return HashComparisonResponse(
                target_document_id=target_document_id,
                checked_filename=filename,
                checked_sha256=checked_sha256,
                stored_sha256=None,
                is_exact_match=False,
                match_status=IntegrityMatchStatus.NOT_FOUND,
                matched_document_ids=[],
                message=f"No stored hash record found for document_id '{target_document_id}'.",
            )

        is_match = hmac.compare_digest(checked_sha256, record.sha256)
        if is_match:
            return HashComparisonResponse(
                target_document_id=target_document_id,
                checked_filename=filename,
                checked_sha256=checked_sha256,
                stored_sha256=record.sha256,
                is_exact_match=True,
                match_status=IntegrityMatchStatus.EXACT_MATCH,
                matched_document_ids=[record.document_id],
                message=(
                    f"Uploaded file is byte-for-byte identical to stored document '{record.document_id}'."
                ),
            )

        return HashComparisonResponse(
            target_document_id=target_document_id,
            checked_filename=filename,
            checked_sha256=checked_sha256,
            stored_sha256=record.sha256,
            is_exact_match=False,
            match_status=IntegrityMatchStatus.MISMATCH,
            matched_document_ids=[],
            message=(
                f"Uploaded file SHA-256 does not match stored document '{record.document_id}'."
            ),
        )

    matches = hash_store.find_by_sha256(checked_sha256)
    if matches:
        matched_ids = [item.document_id for item in matches]
        return HashComparisonResponse(
            target_document_id=None,
            checked_filename=filename,
            checked_sha256=checked_sha256,
            stored_sha256=checked_sha256,
            is_exact_match=True,
            match_status=IntegrityMatchStatus.EXACT_MATCH,
            matched_document_ids=matched_ids,
            message=(
                f"Uploaded file is byte-for-byte identical to {len(matched_ids)} stored document(s)."
            ),
        )

    return HashComparisonResponse(
        target_document_id=None,
        checked_filename=filename,
        checked_sha256=checked_sha256,
        stored_sha256=None,
        is_exact_match=False,
        match_status=IntegrityMatchStatus.NOT_FOUND,
        matched_document_ids=[],
        message="No previously stored document matches the uploaded file's SHA-256 hash.",
    )
