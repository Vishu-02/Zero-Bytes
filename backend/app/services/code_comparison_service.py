"""Comparison service for QR codes and barcodes across original and suspected documents."""

from __future__ import annotations

import math

from app.schemas.codes import (
    CodeComparisonResponse,
    CodeDifference,
    CodeScanResponse,
    DetectedCode,
)


def _center_distance(a: DetectedCode, b: DetectedCode) -> float:
    ax = a.bounding_box.x + (a.bounding_box.width / 2.0)
    ay = a.bounding_box.y + (a.bounding_box.height / 2.0)
    bx = b.bounding_box.x + (b.bounding_box.width / 2.0)
    by = b.bounding_box.y + (b.bounding_box.height / 2.0)
    return math.hypot(ax - bx, ay - by)


def compare_document_codes(
    original: CodeScanResponse,
    suspected: CodeScanResponse,
    *,
    location_tolerance: float = 0.05,
) -> CodeComparisonResponse:
    """Compare QR codes and barcodes between a reference and suspected document."""
    orig_codes = list(original.codes)
    susp_codes = list(suspected.codes)

    if not orig_codes and not susp_codes:
        return CodeComparisonResponse(
            original_document_id=original.document_id,
            suspected_document_id=suspected.document_id,
            overall_status="no_codes_found",
            original_code_count=0,
            suspected_code_count=0,
            differences=[],
            original_codes=[],
            suspected_codes=[],
            warnings=list(dict.fromkeys(original.warnings + suspected.warnings)),
        )

    matched_orig: set[int] = set()
    matched_susp: set[int] = set()
    differences: list[CodeDifference] = []

    # 1. Exact payload + format + kind matches (check for relocation)
    for oi, oc in enumerate(orig_codes):
        if oc.payload is None:
            continue
        best_si: int | None = None
        best_dist = float("inf")
        for si, sc in enumerate(susp_codes):
            if si in matched_susp or sc.payload is None:
                continue
            if (
                oc.code_kind == sc.code_kind
                and oc.format == sc.format
                and oc.payload == sc.payload
            ):
                dist = _center_distance(oc, sc) + (0.0 if oc.page == sc.page else 10.0)
                if dist < best_dist:
                    best_dist = dist
                    best_si = si

        if best_si is not None:
            matched_orig.add(oi)
            matched_susp.add(best_si)
            sc = susp_codes[best_si]
            if oc.page != sc.page or _center_distance(oc, sc) > location_tolerance:
                differences.append(
                    CodeDifference(
                        change_type="relocated",
                        code_kind=oc.code_kind,
                        original_code=oc,
                        suspected_code=sc,
                        details=(
                            f"{oc.format} payload matched, but location shifted from "
                            f"page {oc.page} to page {sc.page}."
                        ),
                    )
                )

    # 2. Pair remaining same-kind codes on same page (or closest) as replaced
    unmatched_orig = [i for i in range(len(orig_codes)) if i not in matched_orig]
    unmatched_susp = [i for i in range(len(susp_codes)) if i not in matched_susp]

    for oi in list(unmatched_orig):
        oc = orig_codes[oi]
        candidate_si: int | None = None
        best_dist = float("inf")
        for si in unmatched_susp:
            if si in matched_susp:
                continue
            sc = susp_codes[si]
            if oc.code_kind != sc.code_kind:
                continue
            dist = _center_distance(oc, sc) + (0.0 if oc.page == sc.page else 10.0)
            if dist < best_dist:
                best_dist = dist
                candidate_si = si

        if candidate_si is not None:
            matched_orig.add(oi)
            matched_susp.add(candidate_si)
            sc = susp_codes[candidate_si]
            differences.append(
                CodeDifference(
                    change_type="replaced",
                    code_kind=oc.code_kind,
                    original_code=oc,
                    suspected_code=sc,
                    details=(
                        f"{oc.format} on page {oc.page} replaced or modified "
                        f"(original='{oc.payload}', suspected='{sc.payload}')."
                    ),
                )
            )

    # 3. Remaining unmatched original codes -> removed
    for oi in range(len(orig_codes)):
        if oi not in matched_orig:
            oc = orig_codes[oi]
            differences.append(
                CodeDifference(
                    change_type="removed",
                    code_kind=oc.code_kind,
                    original_code=oc,
                    suspected_code=None,
                    details=f"{oc.format} present on page {oc.page} of original document is missing.",
                )
            )

    # 4. Remaining unmatched suspected codes -> added
    for si in range(len(susp_codes)):
        if si not in matched_susp:
            sc = susp_codes[si]
            differences.append(
                CodeDifference(
                    change_type="added",
                    code_kind=sc.code_kind,
                    original_code=None,
                    suspected_code=sc,
                    details=f"New {sc.format} detected on page {sc.page} of suspected document.",
                )
            )

    warnings = list(dict.fromkeys(original.warnings + suspected.warnings))
    overall_status = "anomalies_detected" if (differences or warnings) else "identical"

    return CodeComparisonResponse(
        original_document_id=original.document_id,
        suspected_document_id=suspected.document_id,
        overall_status=overall_status,  # type: ignore[arg-type]
        original_code_count=len(orig_codes),
        suspected_code_count=len(susp_codes),
        differences=differences,
        original_codes=orig_codes,
        suspected_codes=susp_codes,
        warnings=warnings,
    )
