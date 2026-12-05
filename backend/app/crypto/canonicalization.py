"""Deterministic canonical JSON serialization for DocuProof certificates.

Canonicalization Rules (must be identical across issuance and verification):
1. Convert `CertificatePayload` to a JSON-compatible dictionary using
   `model_dump(mode="json")`, which serializes `date` values as ISO 8601
   `YYYY-MM-DD` strings and preserves all agreed certificate fields.
2. Do not include any signature or signature metadata inside the signed payload.
3. Sort all JSON object keys lexicographically (`sort_keys=True`).
4. Use compact separators `(",", ":")` with no extra whitespace.
5. Preserve Unicode characters (`ensure_ascii=False`) and encode as UTF-8 bytes.
"""

import json

from app.schemas.certificate import CertificatePayload


def canonicalize_certificate_payload(payload: CertificatePayload) -> bytes:
    """Serialize a CertificatePayload into deterministic canonical UTF-8 JSON bytes."""
    data = payload.model_dump(mode="json")
    canonical_str = json.dumps(
        data,
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    )
    return canonical_str.encode("utf-8")
