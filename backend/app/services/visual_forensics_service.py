"""Phase 5 image and visual forensics service (pixel diff, copy-move, splicing, text-region correlation)."""

from __future__ import annotations

import base64
import io
import math
from collections import defaultdict
from typing import Optional

import cv2
import numpy as np
from PIL import Image

from app.document_processing import DocumentType, process_image_bytes, process_pdf_bytes
from app.schemas.comparison import BoundingBox, TextExtractionResponse
from app.schemas.document import SupportedFileType
from app.schemas.visual_forensics import (
    PageVisualArtifacts,
    SeverityLevel,
    VisualDifferenceFinding,
    VisualFindingType,
    VisualForensicsResponse,
)
from app.services.comparison_service import compare_pdf_formatting
from app.services.file_validator import UploadValidationError
from app.services.text_extraction_service import extract_document_text


def _clamp01(value: float) -> float:
    return max(0.0, min(1.0, value))


def _bbox_iou(a: BoundingBox, b: BoundingBox) -> float:
    ax1, ay1, ax2, ay2 = a.x, a.y, a.x + a.width, a.y + a.height
    bx1, by1, bx2, by2 = b.x, b.y, b.x + b.width, b.y + b.height
    ix1, iy1 = max(ax1, bx1), max(ay1, by1)
    ix2, iy2 = min(ax2, bx2), min(ay2, by2)
    if ix2 <= ix1 or iy2 <= iy1:
        return 0.0
    inter = (ix2 - ix1) * (iy2 - iy1)
    union = max(1e-9, a.width * a.height + b.width * b.height - inter)
    return inter / union


def _region_ref(prefix: str, page: int, bbox: BoundingBox) -> str:
    return (
        f"{prefix}_p{page}"
        f"[x={bbox.x:.3f},y={bbox.y:.3f},w={bbox.width:.3f},h={bbox.height:.3f}]"
    )


def _encode_png_base64(rgb_array: np.ndarray) -> str:
    buf = io.BytesIO()
    Image.fromarray(rgb_array).save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("ascii")


def _render_pages_rgb(data: bytes, file_type: SupportedFileType, *, dpi: int) -> list[np.ndarray]:
    if file_type == SupportedFileType.TXT:
        raise UploadValidationError(
            "Visual forensics is supported for PDF, PNG, and JPG documents only, not TXT.",
            status_code=400,
            code="INVALID_FILE_TYPE",
        )
    if file_type == SupportedFileType.PDF:
        pages, _meta = process_pdf_bytes(data, dpi=dpi)
        return [p.rgb_image for p in pages if p.rgb_image is not None]

    doc_type = DocumentType(file_type.value)
    rgb_img, _ocr, _info = process_image_bytes(data, doc_type)
    return [rgb_img]


def _align_images(
    orig_rgb: np.ndarray,
    susp_rgb: np.ndarray,
) -> tuple[np.ndarray, np.ndarray, bool]:
    oh, ow = orig_rgb.shape[:2]
    sh, sw = susp_rgb.shape[:2]
    if (sh, sw) == (oh, ow):
        return orig_rgb, susp_rgb, False
    interp = cv2.INTER_AREA if (sw * sh) > (ow * oh) else cv2.INTER_CUBIC
    aligned_susp = cv2.resize(susp_rgb, (ow, oh), interpolation=interp)
    return orig_rgb, aligned_susp, True


def _detect_pixel_and_region_diffs(
    orig_rgb: np.ndarray,
    susp_rgb: np.ndarray,
    *,
    page_num: int,
    was_resized: bool,
) -> tuple[list[VisualDifferenceFinding], np.ndarray, float, float, bool]:
    """Detect pixel-level and localized edits while separating global compression/resize noise."""
    h, w = orig_rgb.shape[:2]
    abs_diff = cv2.absdiff(orig_rgb, susp_rgb)
    max_diff = np.max(abs_diff, axis=2)
    global_mean = float(np.mean(abs_diff))
    changed_ratio = float(np.mean(max_diff > 10))
    findings: list[VisualDifferenceFinding] = []

    if int(np.max(max_diff)) == 0 and not was_resized:
        return findings, max_diff, global_mean, changed_ratio, False

    p99 = float(np.percentile(max_diff, 99))
    is_global_compression_or_resize = was_resized or (changed_ratio > 0.25 and p99 < 45.0)

    if is_global_compression_or_resize:
        full_box = BoundingBox(page=page_num, x=0.0, y=0.0, width=1.0, height=1.0)
        findings.append(
            VisualDifferenceFinding(
                page=page_num,
                bounding_box=full_box,
                difference_type=VisualFindingType.COMPRESSION_OR_RESIZE_NOISE,
                severity=SeverityLevel.INFO if changed_ratio < 0.5 else SeverityLevel.LOW,
                confidence=0.85,
                original_region_ref=_region_ref("orig", page_num, full_box),
                modified_region_ref=_region_ref("susp", page_num, full_box),
                mean_pixel_delta=round(global_mean, 3),
                changed_pixel_count=int(np.count_nonzero(max_diff > 10)),
                description=(
                    "Global low-magnitude differences consistent with image resizing or "
                    "lossy recompression rather than a localized edit."
                ),
                limitations="Lossy recompression can mask very subtle localized pixel edits.",
            )
        )
        # Still check for strong localized edits above compression/resizing edge blur
        mask = (max_diff > 100).astype(np.uint8) * 255
    else:
        nonzero_count = int(np.count_nonzero(max_diff > 0))
        if nonzero_count <= 25:
            # Capture even a 1-pixel modification on clean images
            mask = (max_diff > 0).astype(np.uint8) * 255
        else:
            mask = (max_diff > 15).astype(np.uint8) * 255
            kernel = np.ones((5, 5), np.uint8)
            mask = cv2.dilate(mask, kernel, iterations=1)

    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    page_area = float(max(1, w * h))
    localized_found = False

    for cnt in contours:
        x, y, cw, ch = cv2.boundingRect(cnt)
        if is_global_compression_or_resize and (cw * ch) < 64:
            continue
        region_slice = max_diff[y : y + ch, x : x + cw]
        changed_px = int(np.count_nonzero(region_slice > 0))
        if changed_px == 0:
            continue

        localized_found = True
        mean_delta = float(np.mean(region_slice[region_slice > 0]))
        area_ratio = (cw * ch) / page_area
        bbox = BoundingBox(
            page=page_num,
            x=_clamp01(x / float(w)),
            y=_clamp01(y / float(h)),
            width=_clamp01(max(1, cw) / float(w)),
            height=_clamp01(max(1, ch) / float(h)),
        )
        is_small = area_ratio < 0.05
        finding_type = (
            VisualFindingType.SMALL_REGION_EDIT if is_small else VisualFindingType.PIXEL_DIFFERENCE
        )
        severity = (
            SeverityLevel.HIGH
            if mean_delta >= 50.0 and changed_px >= 10
            else SeverityLevel.MEDIUM
            if mean_delta >= 20.0
            else SeverityLevel.LOW
        )
        findings.append(
            VisualDifferenceFinding(
                page=page_num,
                bounding_box=bbox,
                difference_type=finding_type,
                severity=severity,
                confidence=round(min(0.98, 0.55 + (mean_delta / 255.0) * 0.45), 3),
                original_region_ref=_region_ref("orig", page_num, bbox),
                modified_region_ref=_region_ref("susp", page_num, bbox),
                mean_pixel_delta=round(mean_delta, 2),
                changed_pixel_count=changed_px,
                description=(
                    f"Detected {'small-region' if is_small else 'visual'} pixel difference "
                    f"({changed_px} changed pixel(s), mean delta {mean_delta:.1f})."
                ),
            )
        )

    return findings, max_diff, global_mean, changed_ratio, (is_global_compression_or_resize and not localized_found)


def _detect_copy_move(susp_rgb: np.ndarray, *, page_num: int) -> list[VisualDifferenceFinding]:
    """Detect duplicated non-uniform patches within a single page (copy-move indicator)."""
    h, w = susp_rgb.shape[:2]
    scale = min(1.0, 480.0 / float(max(1, w)))
    work_w = max(32, int(round(w * scale)))
    work_h = max(32, int(round(h * scale)))
    gray = cv2.cvtColor(cv2.resize(susp_rgb, (work_w, work_h)), cv2.COLOR_RGB2GRAY)

    block_size = 16
    stride = 8
    buckets: dict[tuple[int, ...], list[tuple[int, int, np.ndarray]]] = defaultdict(list)

    for y in range(0, work_h - block_size + 1, stride):
        for x in range(0, work_w - block_size + 1, stride):
            patch = gray[y : y + block_size, x : x + block_size]
            if float(np.std(patch)) < 14.0:
                continue
            mini = cv2.resize(patch, (4, 4), interpolation=cv2.INTER_AREA)
            key = tuple(int(v // 16) for v in mini.flatten())
            buckets[key].append((x, y, patch))

    for key, entries in buckets.items():
        if len(entries) < 2:
            continue
        for i in range(len(entries)):
            x1, y1, p1 = entries[i]
            for j in range(i + 1, min(len(entries), i + 10)):
                x2, y2, p2 = entries[j]
                if math.hypot(x1 - x2, y1 - y2) < 32.0:
                    continue
                mae = float(np.mean(np.abs(p1.astype(np.float32) - p2.astype(np.float32))))
                if mae < 4.5:
                    bbox = BoundingBox(
                        page=page_num,
                        x=_clamp01(x2 / float(work_w)),
                        y=_clamp01(y2 / float(work_h)),
                        width=_clamp01(block_size / float(work_w)),
                        height=_clamp01(block_size / float(work_h)),
                    )
                    orig_box = BoundingBox(
                        page=page_num,
                        x=_clamp01(x1 / float(work_w)),
                        y=_clamp01(y1 / float(work_h)),
                        width=_clamp01(block_size / float(work_w)),
                        height=_clamp01(block_size / float(work_h)),
                    )
                    return [
                        VisualDifferenceFinding(
                            page=page_num,
                            bounding_box=bbox,
                            difference_type=VisualFindingType.COPY_MOVE_SUSPECT,
                            severity=SeverityLevel.MEDIUM,
                            confidence=0.72,
                            original_region_ref=_region_ref("dup_src", page_num, orig_box),
                            modified_region_ref=_region_ref("dup_dst", page_num, bbox),
                            mean_pixel_delta=round(mae, 2),
                            description=(
                                "Detected duplicated non-uniform image patch consistent with "
                                "copy-move (pasted region) within the page."
                            ),
                            limitations="Repeated decorative logos or stamps can also trigger copy-move similarity.",
                        )
                    ]
    return []


def _detect_splicing_anomalies(susp_rgb: np.ndarray, *, page_num: int) -> list[VisualDifferenceFinding]:
    """Check for localized noise-residual / boundary anomalies indicative of splicing."""
    h, w = susp_rgb.shape[:2]
    gray = cv2.cvtColor(susp_rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    residual = np.abs(gray - blurred)

    cell = 32
    cell_scores: list[tuple[int, int, float]] = []
    for y in range(0, h - cell + 1, cell):
        for x in range(0, w - cell + 1, cell):
            patch = gray[y : y + cell, x : x + cell]
            if float(np.std(patch)) < 6.0:
                continue
            res_mean = float(np.mean(residual[y : y + cell, x : x + cell]))
            cell_scores.append((x, y, res_mean))

    if len(cell_scores) < 6:
        return []

    median_res = float(np.median([s[2] for s in cell_scores]))
    if median_res < 0.5:
        return []

    anomalies = [s for s in cell_scores if s[2] > max(6.0, median_res * 4.0)]
    if not anomalies or len(anomalies) > len(cell_scores) * 0.25:
        return []

    x, y, score = max(anomalies, key=lambda item: item[2])
    bbox = BoundingBox(
        page=page_num,
        x=_clamp01(x / float(w)),
        y=_clamp01(y / float(h)),
        width=_clamp01(cell / float(w)),
        height=_clamp01(cell / float(h)),
    )
    return [
        VisualDifferenceFinding(
            page=page_num,
            bounding_box=bbox,
            difference_type=VisualFindingType.SPLICING_BOUNDARY_ANOMALY,
            severity=SeverityLevel.LOW,
            confidence=0.60,
            original_region_ref=_region_ref("median_baseline", page_num, bbox),
            modified_region_ref=_region_ref("susp_splice", page_num, bbox),
            description=(
                f"Localized high-frequency noise/texture residual ({score:.2f} vs median {median_res:.2f}) "
                "may indicate a spliced region or sharp synthetic overlay."
            ),
            limitations="High-contrast QR codes, fine borders, or text edges can also elevate local residuals.",
        )
    ]


def _correlate_text_and_formatting(
    orig_ext: Optional[TextExtractionResponse],
    susp_ext: Optional[TextExtractionResponse],
    orig_rgb: np.ndarray,
    susp_rgb: np.ndarray,
    *,
    page_num: int,
    existing_findings: list[VisualDifferenceFinding],
) -> list[VisualDifferenceFinding]:
    """Correlate localized visual diffs with Phase 3 text blocks and PDF formatting spans."""
    extra_findings: list[VisualDifferenceFinding] = []
    h, w = orig_rgb.shape[:2]

    # 1. Digital PDF formatting inconsistencies (font, size, color, bold/italic, coordinates)
    if orig_ext is not None and susp_ext is not None:
        fmt_diffs = compare_pdf_formatting(orig_ext, susp_ext)
        for fd in fmt_diffs:
            if fd.page != page_num:
                continue
            extra_findings.append(
                VisualDifferenceFinding(
                    page=page_num,
                    bounding_box=fd.suspected_style.bounding_box,
                    difference_type=VisualFindingType.FONT_COLOR_OR_ALIGNMENT_INCONSISTENCY,
                    severity=SeverityLevel.MEDIUM,
                    confidence=0.92,
                    original_region_ref=_region_ref("orig", page_num, fd.original_style.bounding_box),
                    modified_region_ref=_region_ref("susp", page_num, fd.suspected_style.bounding_box),
                    related_text=fd.text,
                    description=(
                        f"Formatting inconsistency in '{fd.text}': {', '.join(fd.changed_attributes)} changed."
                    ),
                )
            )

        # 2. Visual text tampering: localized pixel diffs overlapping Phase 3 text blocks
        susp_page = next((p for p in susp_ext.pages if p.page_number == page_num), None)
        if susp_page is not None:
            for finding in existing_findings:
                if finding.difference_type not in (
                    VisualFindingType.SMALL_REGION_EDIT,
                    VisualFindingType.PIXEL_DIFFERENCE,
                ):
                    continue
                for block in susp_page.blocks:
                    if block.bounding_box and _bbox_iou(finding.bounding_box, block.bounding_box) > 0.05:
                        extra_findings.append(
                            VisualDifferenceFinding(
                                page=page_num,
                                bounding_box=finding.bounding_box,
                                difference_type=VisualFindingType.VISUAL_TEXT_TAMPERING,
                                severity=SeverityLevel.HIGH,
                                confidence=0.88,
                                original_region_ref=finding.original_region_ref,
                                modified_region_ref=finding.modified_region_ref,
                                related_text=block.text[:120],
                                mean_pixel_delta=finding.mean_pixel_delta,
                                description=(
                                    f"Visual modification overlaps text region '{block.text[:60]}'."
                                ),
                            )
                        )
                        break

    # 3. For non-PDF images (no digital spans), check foreground color shift inside localized edits
    if orig_ext is None or orig_ext.file_type != SupportedFileType.PDF:
        for finding in existing_findings:
            if finding.difference_type not in (
                VisualFindingType.SMALL_REGION_EDIT,
                VisualFindingType.PIXEL_DIFFERENCE,
            ):
                continue
            bb = finding.bounding_box
            x0, y0 = int(bb.x * w), int(bb.y * h)
            x1, y1 = min(w, int((bb.x + bb.width) * w) + 1), min(h, int((bb.y + bb.height) * h) + 1)
            if x1 <= x0 or y1 <= y0:
                continue
            o_patch = orig_rgb[y0:y1, x0:x1]
            s_patch = susp_rgb[y0:y1, x0:x1]
            o_fg = o_patch[np.min(o_patch, axis=2) < 200]
            s_fg = s_patch[np.min(s_patch, axis=2) < 200]
            if len(o_fg) >= 5 and len(s_fg) >= 5:
                color_dist = float(np.linalg.norm(np.mean(o_fg, axis=0) - np.mean(s_fg, axis=0)))
                if color_dist > 40.0:
                    extra_findings.append(
                        VisualDifferenceFinding(
                            page=page_num,
                            bounding_box=bb,
                            difference_type=VisualFindingType.FONT_COLOR_OR_ALIGNMENT_INCONSISTENCY,
                            severity=SeverityLevel.MEDIUM,
                            confidence=0.78,
                            original_region_ref=finding.original_region_ref,
                            modified_region_ref=finding.modified_region_ref,
                            description=(
                                f"Foreground ink/color shift detected in modified region (RGB delta {color_dist:.1f})."
                            ),
                            limitations="Global color profile changes can also shift RGB values.",
                        )
                    )

    return extra_findings


def _render_visual_artifacts(
    susp_rgb: np.ndarray,
    max_diff: np.ndarray,
    findings: list[VisualDifferenceFinding],
    *,
    include_heatmap: bool,
    include_highlight: bool,
) -> tuple[Optional[str], Optional[str]]:
    heatmap_b64: Optional[str] = None
    highlight_b64: Optional[str] = None

    if include_heatmap:
        scaled = np.clip(max_diff.astype(np.float32) * 4.0, 0, 255).astype(np.uint8)
        bgr_map = cv2.applyColorMap(scaled, cv2.COLORMAP_JET)
        rgb_map = cv2.cvtColor(bgr_map, cv2.COLOR_BGR2RGB)
        heatmap_b64 = _encode_png_base64(rgb_map)

    if include_highlight:
        annotated = susp_rgb.copy()
        h, w = annotated.shape[:2]
        for finding in findings:
            if finding.difference_type == VisualFindingType.COMPRESSION_OR_RESIZE_NOISE:
                continue
            bb = finding.bounding_box
            x0, y0 = max(0, int(bb.x * w)), max(0, int(bb.y * h))
            x1, y1 = min(w - 1, int((bb.x + bb.width) * w)), min(h - 1, int((bb.y + bb.height) * h))
            color = (220, 38, 38) if finding.severity in (SeverityLevel.HIGH, SeverityLevel.MEDIUM) else (234, 179, 8)
            cv2.rectangle(annotated, (x0, y0), (max(x0 + 2, x1), max(y0 + 2, y1)), color, 2)
            cv2.putText(
                annotated,
                finding.difference_type.value[:18],
                (x0, max(12, y0 - 4)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.4,
                color,
                1,
            )
        highlight_b64 = _encode_png_base64(annotated)

    return heatmap_b64, highlight_b64


def run_visual_forensics_comparison(
    orig_bytes: bytes,
    susp_bytes: bytes,
    *,
    original_document_id: str,
    original_filename: str,
    original_type: SupportedFileType,
    suspected_document_id: str,
    suspected_filename: str,
    suspected_type: SupportedFileType,
    include_heatmaps: bool = True,
    include_highlighted_images: bool = True,
    dpi: int = 200,
) -> VisualForensicsResponse:
    """Compare original and suspected documents visually across all pages."""
    orig_pages = _render_pages_rgb(orig_bytes, original_type, dpi=dpi)
    susp_pages = _render_pages_rgb(susp_bytes, suspected_type, dpi=dpi)

    warnings: list[str] = []
    if len(orig_pages) != len(susp_pages):
        warnings.append(
            f"Page count mismatch: original has {len(orig_pages)} page(s), suspected has {len(susp_pages)} page(s)."
        )

    # Best-effort Phase 3 text/formatting extraction (never fails visual forensics if OCR unavailable)
    orig_ext: Optional[TextExtractionResponse] = None
    susp_ext: Optional[TextExtractionResponse] = None
    try:
        orig_ext = extract_document_text(
            orig_bytes,
            document_id=original_document_id,
            filename=original_filename,
            file_type=original_type,
        )
        susp_ext = extract_document_text(
            susp_bytes,
            document_id=suspected_document_id,
            filename=suspected_filename,
            file_type=suspected_type,
        )
    except UploadValidationError:
        orig_ext = None
        susp_ext = None

    pages_to_compare = min(len(orig_pages), len(susp_pages))
    all_findings: list[VisualDifferenceFinding] = []
    page_artifacts: list[PageVisualArtifacts] = []
    any_harmless_only = False

    for idx in range(pages_to_compare):
        page_num = idx + 1
        o_rgb, s_rgb, was_resized = _align_images(orig_pages[idx], susp_pages[idx])
        h, w = o_rgb.shape[:2]

        page_findings, max_diff, global_mean, changed_ratio, harmless_only = _detect_pixel_and_region_diffs(
            o_rgb,
            s_rgb,
            page_num=page_num,
            was_resized=was_resized,
        )
        if harmless_only:
            any_harmless_only = True

        # Only run copy-move and splicing checks when localized pixel differences exist
        if int(np.max(max_diff)) > 0 and not harmless_only:
            page_findings.extend(_detect_copy_move(s_rgb, page_num=page_num))
            page_findings.extend(_detect_splicing_anomalies(s_rgb, page_num=page_num))
        page_findings.extend(
            _correlate_text_and_formatting(
                orig_ext,
                susp_ext,
                o_rgb,
                s_rgb,
                page_num=page_num,
                existing_findings=page_findings,
            )
        )

        heatmap_b64, highlight_b64 = _render_visual_artifacts(
            s_rgb,
            max_diff,
            page_findings,
            include_heatmap=include_heatmaps,
            include_highlight=include_highlighted_images,
        )

        all_findings.extend(page_findings)
        page_artifacts.append(
            PageVisualArtifacts(
                page=page_num,
                width=w,
                height=h,
                aligned_dimensions=(w, h),
                was_resized_to_match=was_resized,
                global_mean_abs_diff=round(global_mean, 4),
                changed_pixel_ratio=round(changed_ratio, 6),
                diff_heatmap_base64=heatmap_b64,
                highlighted_image_base64=highlight_b64,
            )
        )

    suspicious = [
        f
        for f in all_findings
        if f.difference_type != VisualFindingType.COMPRESSION_OR_RESIZE_NOISE
    ]
    if suspicious or warnings:
        overall_status = "visual_anomalies_detected"
    elif any_harmless_only:
        overall_status = "harmless_compression_or_resize"
    else:
        overall_status = "visually_identical"

    return VisualForensicsResponse(
        original_document_id=original_document_id,
        suspected_document_id=suspected_document_id,
        overall_status=overall_status,  # type: ignore[arg-type]
        pages_compared=pages_to_compare,
        findings=all_findings,
        page_artifacts=page_artifacts,
        warnings=warnings,
    )
