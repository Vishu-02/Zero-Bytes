"""Document comparison engine using difflib and structured field comparison."""

from __future__ import annotations

import difflib
import string
from typing import Literal, Optional

from app.schemas.comparison import (
    CharacterDiff,
    ComparisonStatus,
    DocumentComparisonResponse,
    FieldDifference,
    FormattingDiff,
    TextDiffSegment,
    TextExtractionResponse,
    TextSpanStyle,
)
from app.services.field_extractor_service import (
    CERTIFICATE_FIELD_KEYS,
    UNKNOWN_VALUE,
    extract_certificate_fields,
)
from app.services.text_normalization_service import normalize_text

LOW_OCR_CONFIDENCE_THRESHOLD = 0.70


def _classify_char_diff(
    orig_chars: str,
    susp_chars: str,
) -> Literal["whitespace", "punctuation", "newline", "tab", "character", "mixed"]:
    """Classify an exact character diff slice without altering the characters."""
    combined = orig_chars + susp_chars
    if not combined:
        return "character"
    if all(ch in "\r\n" for ch in combined):
        return "newline"
    if all(ch == "\t" for ch in combined):
        return "tab"
    if all(ch == " " or ch.isspace() for ch in combined):
        return "whitespace"
    if all(ch in string.punctuation for ch in combined):
        return "punctuation"
    if any(ch.isspace() for ch in combined) and any(not ch.isspace() for ch in combined):
        return "mixed"
    return "character"


def compute_character_diffs(original_text: str, suspected_text: str) -> list[CharacterDiff]:
    """Compute exact character-level diffs without normalizing whitespace or punctuation."""
    matcher = difflib.SequenceMatcher(None, original_text, suspected_text, autojunk=False)
    diffs: list[CharacterDiff] = []

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            continue
        orig_slice = original_text[i1:i2]
        susp_slice = suspected_text[j1:j2]
        prefix = original_text[:i1]
        line_number = prefix.count("\n") + 1
        last_nl = prefix.rfind("\n")
        column_number = (i1 - last_nl) if last_nl != -1 else (i1 + 1)

        diffs.append(
            CharacterDiff(
                change_type=tag,  # type: ignore[arg-type]
                category=_classify_char_diff(orig_slice, susp_slice),
                original_chars=orig_slice,
                suspected_chars=susp_slice,
                original_index=i1,
                suspected_index=j1,
                original_end=i2,
                suspected_end=j2,
                line_number=line_number,
                column_number=column_number,
            )
        )

    return diffs


def compare_pdf_formatting(
    original: TextExtractionResponse,
    suspected: TextExtractionResponse,
    *,
    coord_tolerance: float = 0.005,
) -> list[FormattingDiff]:
    """Compare font family, size, color, bold/italic styling, and coordinates for digital PDFs."""
    orig_spans: list[TextSpanStyle] = [s for p in original.pages for s in p.spans]
    susp_spans: list[TextSpanStyle] = [s for p in suspected.pages for s in p.spans]
    if not orig_spans or not susp_spans:
        return []

    orig_tokens = [s.text.strip() for s in orig_spans]
    susp_tokens = [s.text.strip() for s in susp_spans]
    matcher = difflib.SequenceMatcher(None, orig_tokens, susp_tokens, autojunk=False)

    formatting_diffs: list[FormattingDiff] = []
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag != "equal":
            continue
        for o_idx, s_idx in zip(range(i1, i2), range(j1, j2)):
            o_span = orig_spans[o_idx]
            s_span = susp_spans[s_idx]
            changed_attrs: list[str] = []

            if o_span.font_family != s_span.font_family:
                changed_attrs.append("font_family")
            if abs(o_span.font_size - s_span.font_size) > 0.1:
                changed_attrs.append("font_size")
            if o_span.font_color.lower() != s_span.font_color.lower():
                changed_attrs.append("font_color")
            if o_span.is_bold != s_span.is_bold:
                changed_attrs.append("is_bold")
            if o_span.is_italic != s_span.is_italic:
                changed_attrs.append("is_italic")
            if (
                abs(o_span.bounding_box.x - s_span.bounding_box.x) > coord_tolerance
                or abs(o_span.bounding_box.y - s_span.bounding_box.y) > coord_tolerance
            ):
                changed_attrs.append("coordinates")

            if changed_attrs:
                formatting_diffs.append(
                    FormattingDiff(
                        page=s_span.page,
                        text=o_span.text,
                        changed_attributes=changed_attrs,
                        original_style=o_span,
                        suspected_style=s_span,
                    )
                )

    return formatting_diffs


def _estimate_page_hint(extraction: TextExtractionResponse, line_index_zero_based: int) -> Optional[int]:
    """Map a 0-based normalized line index to a 1-based page number when available."""
    cursor = 0
    for page in extraction.pages:
        page_lines = page.normalized_text.splitlines() if page.normalized_text else []
        if cursor <= line_index_zero_based < cursor + max(1, len(page_lines)):
            return page.page_number
        cursor += len(page_lines)
    return 1 if extraction.pages else None


def compare_extracted_documents(
    original: TextExtractionResponse,
    suspected: TextExtractionResponse,
) -> DocumentComparisonResponse:
    """Compare two extracted documents (text diff + structured certificate fields)."""
    orig_lines = original.normalized_text.splitlines() if original.normalized_text else []
    susp_lines = suspected.normalized_text.splitlines() if suspected.normalized_text else []

    matcher = difflib.SequenceMatcher(None, orig_lines, susp_lines)
    similarity_ratio = round(matcher.ratio(), 4)

    added_text: list[TextDiffSegment] = []
    removed_text: list[TextDiffSegment] = []
    replaced_text: list[TextDiffSegment] = []

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            continue
        if tag == "insert":
            added_text.append(
                TextDiffSegment(
                    change_type="added",
                    suspected_text="\n".join(susp_lines[j1:j2]),
                    suspected_line_range=(j1 + 1, j2),
                    page_hint=_estimate_page_hint(suspected, j1),
                )
            )
        elif tag == "delete":
            removed_text.append(
                TextDiffSegment(
                    change_type="removed",
                    original_text="\n".join(orig_lines[i1:i2]),
                    original_line_range=(i1 + 1, i2),
                    page_hint=_estimate_page_hint(original, i1),
                )
            )
        elif tag == "replace":
            replaced_text.append(
                TextDiffSegment(
                    change_type="replaced",
                    original_text="\n".join(orig_lines[i1:i2]),
                    suspected_text="\n".join(susp_lines[j1:j2]),
                    original_line_range=(i1 + 1, i2),
                    suspected_line_range=(j1 + 1, j2),
                    page_hint=_estimate_page_hint(suspected, j1),
                )
            )

    orig_fields = extract_certificate_fields(original.original_text)
    susp_fields = extract_certificate_fields(suspected.original_text)

    ocr_confs = [
        c
        for c in (original.average_ocr_confidence, suspected.average_ocr_confidence)
        if c is not None
    ]
    min_ocr_conf = min(ocr_confs) if ocr_confs else 1.0
    is_low_ocr_conf = min_ocr_conf < LOW_OCR_CONFIDENCE_THRESHOLD

    changed_fields: list[FieldDifference] = []
    uncertain_fields: list[FieldDifference] = []

    for key in CERTIFICATE_FIELD_KEYS:
        orig_val = orig_fields[key]
        susp_val = susp_fields[key]

        if orig_val == UNKNOWN_VALUE and susp_val == UNKNOWN_VALUE:
            continue

        if orig_val == UNKNOWN_VALUE or susp_val == UNKNOWN_VALUE:
            uncertain_fields.append(
                FieldDifference(
                    field=key,
                    original_value=orig_val,
                    suspected_value=susp_val,
                    change_type="uncertain",
                    confidence=round(min_ocr_conf * 0.6, 4),
                    note="Field could not be confidently identified in one of the documents.",
                )
            )
            continue

        if normalize_text(orig_val) != normalize_text(susp_val):
            if is_low_ocr_conf:
                uncertain_fields.append(
                    FieldDifference(
                        field=key,
                        original_value=orig_val,
                        suspected_value=susp_val,
                        change_type="uncertain",
                        confidence=round(min_ocr_conf, 4),
                        note="Difference detected under low OCR confidence; verify visually before concluding modification.",
                    )
                )
            else:
                changed_fields.append(
                    FieldDifference(
                        field=key,
                        original_value=orig_val,
                        suspected_value=susp_val,
                        change_type="changed",
                        confidence=round(min_ocr_conf, 4),
                    )
                )

    has_text_diffs = bool(added_text or removed_text or replaced_text)
    if not has_text_diffs and not changed_fields and not uncertain_fields:
        overall_status = ComparisonStatus.IDENTICAL
    elif is_low_ocr_conf and not changed_fields:
        overall_status = ComparisonStatus.UNCERTAIN_OCR
    else:
        overall_status = ComparisonStatus.DIFFERENCES_DETECTED

    confidence_info = {
        "original_extraction_method": original.extraction_method,
        "suspected_extraction_method": suspected.extraction_method,
        "original_average_ocr_confidence": original.average_ocr_confidence,
        "suspected_average_ocr_confidence": suspected.average_ocr_confidence,
        "low_ocr_confidence_threshold": LOW_OCR_CONFIDENCE_THRESHOLD,
        "low_ocr_confidence_warning": is_low_ocr_conf,
    }

    character_diffs = compute_character_diffs(original.original_text, suspected.original_text)
    formatting_diffs = compare_pdf_formatting(original, suspected)

    return DocumentComparisonResponse(
        original_document_id=original.document_id,
        suspected_document_id=suspected.document_id,
        overall_status=overall_status,
        similarity_ratio=similarity_ratio,
        added_text=added_text,
        removed_text=removed_text,
        replaced_text=replaced_text,
        has_exact_text_differences=len(character_diffs) > 0,
        character_diffs=character_diffs,
        has_formatting_differences=len(formatting_diffs) > 0,
        formatting_diffs=formatting_diffs,
        changed_fields=changed_fields,
        uncertain_fields=uncertain_fields,
        original_fields=orig_fields,
        suspected_fields=susp_fields,
        confidence_info=confidence_info,
    )
