"""Text normalization utilities for Phase 3 document comparison."""

from __future__ import annotations

import re
import unicodedata

_OCR_PUNCTUATION_MAP = str.maketrans(
    {
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2013": "-",
        "\u2014": "-",
        "\u00a0": " ",
        "\ufeff": "",
        "\u200b": "",
    }
)


def normalize_text(text: str, *, fix_ocr_noise: bool = True) -> str:
    """Normalize text for comparison while preserving names, dates, and numbers.

    Returns a new normalized string without mutating the original extracted text.
    """
    if not text:
        return ""

    cleaned = unicodedata.normalize("NFKC", text)
    cleaned = cleaned.replace("\r\n", "\n").replace("\r", "\n")

    if fix_ocr_noise:
        cleaned = cleaned.translate(_OCR_PUNCTUATION_MAP)

    normalized_lines: list[str] = []
    for raw_line in cleaned.splitlines():
        collapsed = re.sub(r"[ \t]+", " ", raw_line).strip()
        if collapsed:
            normalized_lines.append(collapsed.lower())

    return "\n".join(normalized_lines)
