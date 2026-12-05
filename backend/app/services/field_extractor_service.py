"""Heuristic structured certificate field extraction without inventing missing values."""

from __future__ import annotations

import re

UNKNOWN_VALUE = "unknown"

CERTIFICATE_FIELD_KEYS = (
    "recipient_name",
    "event_name",
    "issuing_organization",
    "issue_date",
    "certificate_id",
    "achievement_details",
)

_FIELD_PATTERNS: dict[str, list[re.Pattern[str]]] = {
    "recipient_name": [
        re.compile(r"(?:recipient(?:\s+name)?|awarded\s+to|presented\s+to|name)\s*[:\-]\s*(.+)", re.IGNORECASE),
        re.compile(r"this\s+(?:is\s+to\s+)?certif(?:y|ies)\s+that\s+([A-Z][A-Za-z.'\-]+(?:\s+[A-Z][A-Za-z.'\-]+){1,4})"),
    ],
    "event_name": [
        re.compile(r"(?:event(?:\s+name)?|program(?:\s+name)?|workshop|course|conference|hackathon)\s*[:\-]\s*(.+)", re.IGNORECASE),
    ],
    "issuing_organization": [
        re.compile(r"(?:issuing\s+organization|issued\s+by|institution(?:\s+name)?|organization|university|issuer)\s*[:\-]\s*(.+)", re.IGNORECASE),
    ],
    "issue_date": [
        re.compile(r"(?:issue[d]?\s+date|date\s+of\s+issue|date)\s*[:\-]\s*(.+)", re.IGNORECASE),
        re.compile(r"\b(\d{4}-\d{2}-\d{2})\b"),
        re.compile(r"\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b"),
    ],
    "certificate_id": [
        re.compile(r"(?:certificate\s*(?:id|no\.?|number)|cert\s*id|credential\s*id)\s*[:\-]\s*([A-Za-z0-9_.\-/]+)", re.IGNORECASE),
        re.compile(r"\b(CERT-[A-Za-z0-9_-]+)\b"),
    ],
    "achievement_details": [
        re.compile(r"(?:achievement|grade|score|cgpa|result|rank|distinction|participation)\s*[:\-]\s*(.+)", re.IGNORECASE),
    ],
}


def extract_certificate_fields(text: str) -> dict[str, str]:
    """Extract structured certificate fields from text.

    Returns 'unknown' for any field that cannot be confidently identified
    rather than guessing or inventing values.
    """
    extracted: dict[str, str] = {key: UNKNOWN_VALUE for key in CERTIFICATE_FIELD_KEYS}
    if not text or not text.strip():
        return extracted

    lines = [line.strip() for line in text.splitlines() if line.strip()]
    for field_name, patterns in _FIELD_PATTERNS.items():
        for pattern in patterns:
            matched_value: str | None = None
            for line in lines:
                match = pattern.search(line)
                if match:
                    candidate = match.group(1).strip(" .;,")
                    if candidate:
                        matched_value = candidate
                        break
            if matched_value:
                extracted[field_name] = matched_value
                break

    return extracted
