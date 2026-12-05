"""Text extraction service for PDF, TXT, and image (OCR) documents."""

from __future__ import annotations

import os
import subprocess
from collections import defaultdict
from typing import Any, Optional

import numpy as np
import pymupdf
import pytesseract

from app.document_processing import DocumentType, process_image_bytes, process_pdf_bytes
from app.schemas.comparison import (
    BoundingBox,
    ExtractedPage,
    TextBlock,
    TextExtractionResponse,
    TextSpanStyle,
)
from app.schemas.document import SupportedFileType
from app.services.file_validator import UploadValidationError
from app.services.metadata_service import detect_txt_encoding_and_decode
from app.services.text_normalization_service import normalize_text

DEFAULT_OCR_TIMEOUT_SECONDS = 15
DEFAULT_MAX_EXTRACTION_PAGES = 20


def _get_ocr_timeout() -> int:
    raw = os.getenv("OCR_TIMEOUT_SECONDS", "").strip()
    if raw:
        try:
            val = int(raw)
            if val > 0:
                return val
        except ValueError:
            pass
    return DEFAULT_OCR_TIMEOUT_SECONDS


def _get_max_pages() -> int:
    raw = os.getenv("MAX_EXTRACTION_PAGES", "").strip()
    if raw:
        try:
            val = int(raw)
            if val > 0:
                return val
        except ValueError:
            pass
    return DEFAULT_MAX_EXTRACTION_PAGES


def _clamp01(value: float) -> float:
    return max(0.0, min(1.0, value))


def _run_tesseract_ocr(
    ocr_image: np.ndarray,
    *,
    page_number: int,
    timeout_seconds: int,
) -> tuple[str, list[TextBlock], Optional[float]]:
    """Run Tesseract OCR on a preprocessed grayscale array and return text, blocks, and avg confidence."""
    tesseract_cmd = os.getenv("TESSERACT_CMD", "").strip()
    if tesseract_cmd:
        pytesseract.pytesseract.tesseract_cmd = tesseract_cmd

    try:
        data: dict[str, list[Any]] = pytesseract.image_to_data(
            ocr_image,
            output_type=pytesseract.Output.DICT,
            timeout=timeout_seconds,
        )
    except pytesseract.TesseractNotFoundError as exc:
        raise UploadValidationError(
            "Tesseract OCR binary is not installed or not found on PATH.",
            status_code=422,
            code="OCR_UNAVAILABLE",
        ) from exc
    except (subprocess.TimeoutExpired, TimeoutError) as exc:
        raise UploadValidationError(
            f"OCR processing timed out after {timeout_seconds}s.",
            status_code=504,
            code="OCR_TIMEOUT",
        ) from exc
    except RuntimeError as exc:
        if "timeout" in str(exc).lower():
            raise UploadValidationError(
                f"OCR processing timed out after {timeout_seconds}s.",
                status_code=504,
                code="OCR_TIMEOUT",
            ) from exc
        raise UploadValidationError(
            f"OCR extraction failed: {exc}",
            status_code=422,
            code="OCR_EXTRACTION_FAILED",
        ) from exc
    except Exception as exc:
        raise UploadValidationError(
            f"OCR extraction failed: {exc}",
            status_code=422,
            code="OCR_EXTRACTION_FAILED",
        ) from exc

    img_h, img_w = ocr_image.shape[:2]
    n_items = len(data.get("text", []))
    grouped: dict[tuple[int, int, int], list[tuple[str, float, int, int, int, int]]] = defaultdict(list)

    for i in range(n_items):
        word = str(data["text"][i] or "").strip()
        if not word:
            continue
        try:
            conf_raw = float(data["conf"][i])
        except (TypeError, ValueError):
            conf_raw = -1.0
        conf = _clamp01(conf_raw / 100.0) if conf_raw >= 0 else 0.0

        line_key = (
            int(data.get("block_num", [0] * n_items)[i]),
            int(data.get("par_num", [0] * n_items)[i]),
            int(data.get("line_num", [0] * n_items)[i]),
        )
        left = int(data["left"][i])
        top = int(data["top"][i])
        width = int(data["width"][i])
        height = int(data["height"][i])
        grouped[line_key].append((word, conf, left, top, width, height))

    blocks: list[TextBlock] = []
    lines_text: list[str] = []
    all_confs: list[float] = []

    for idx, line_key in enumerate(sorted(grouped.keys())):
        items = grouped[line_key]
        line_str = " ".join(item[0] for item in items)
        lines_text.append(line_str)

        confs = [item[1] for item in items]
        all_confs.extend(confs)
        line_conf = sum(confs) / len(confs) if confs else 0.0

        x0 = min(item[2] for item in items)
        y0 = min(item[3] for item in items)
        x1 = max(item[2] + item[4] for item in items)
        y1 = max(item[3] + item[5] for item in items)

        bbox = BoundingBox(
            page=page_number,
            x=_clamp01(x0 / float(img_w)) if img_w > 0 else 0.0,
            y=_clamp01(y0 / float(img_h)) if img_h > 0 else 0.0,
            width=_clamp01((x1 - x0) / float(img_w)) if img_w > 0 else 0.0,
            height=_clamp01((y1 - y0) / float(img_h)) if img_h > 0 else 0.0,
        )
        blocks.append(
            TextBlock(
                page=page_number,
                block_index=idx,
                text=line_str,
                source="ocr",
                confidence=round(line_conf, 4),
                bounding_box=bbox,
            )
        )

    avg_conf = round(sum(all_confs) / len(all_confs), 4) if all_confs else None
    return "\n".join(lines_text), blocks, avg_conf


def _extract_pdf_page_spans(
    page: pymupdf.Page,
    *,
    page_num: int,
    page_w: float,
    page_h: float,
) -> list[TextSpanStyle]:
    """Extract span-level font, size, color, style, and coordinate metadata from a digital PDF page."""
    spans_out: list[TextSpanStyle] = []
    page_dict = page.get_text("dict") or {}
    for block in page_dict.get("blocks", []):
        if int(block.get("type", -1)) != 0:
            continue
        for line in block.get("lines", []):
            for span in line.get("spans", []):
                span_text = str(span.get("text", ""))
                if not span_text.strip():
                    continue
                font_family = str(span.get("font", "unknown"))
                font_size = round(float(span.get("size", 12.0)), 2)
                if font_size <= 0.0:
                    font_size = 1.0
                color_int = int(span.get("color", 0)) & 0xFFFFFF
                font_color = f"#{color_int:06x}"
                flags = int(span.get("flags", 0))
                font_lower = font_family.lower()
                is_bold = bool(flags & 16) or ("bold" in font_lower)
                is_italic = bool(flags & 2) or ("italic" in font_lower) or ("oblique" in font_lower)
                sx0, sy0, sx1, sy1 = (float(v) for v in span.get("bbox", (0.0, 0.0, 0.0, 0.0)))
                spans_out.append(
                    TextSpanStyle(
                        page=page_num,
                        text=span_text,
                        font_family=font_family,
                        font_size=font_size,
                        font_color=font_color,
                        is_bold=is_bold,
                        is_italic=is_italic,
                        bounding_box=BoundingBox(
                            page=page_num,
                            x=_clamp01(sx0 / page_w),
                            y=_clamp01(sy0 / page_h),
                            width=_clamp01((sx1 - sx0) / page_w),
                            height=_clamp01((sy1 - sy0) / page_h),
                        ),
                    )
                )
    return spans_out


def _extract_pdf_document(
    data: bytes,
    *,
    fix_ocr_noise: bool,
) -> tuple[list[ExtractedPage], str, Optional[float], list[str]]:
    """Extract text blocks in reading order from PDF, falling back to OCR when scanned."""
    max_pages = _get_max_pages()
    warnings: list[str] = []
    pages: list[ExtractedPage] = []
    ocr_confs: list[float] = []
    used_ocr = False
    used_pdf_text = False

    doc = pymupdf.open(stream=data, filetype="pdf")
    try:
        if len(doc) > max_pages:
            raise UploadValidationError(
                f"PDF page count ({len(doc)}) exceeds max extraction limit ({max_pages}).",
                status_code=422,
                code="UNPROCESSABLE_DOCUMENT",
            )

        for page_idx in range(len(doc)):
            page = doc.load_page(page_idx)
            page_num = page_idx + 1
            rect = page.rect
            page_w = float(rect.width) if rect.width > 0 else 1.0
            page_h = float(rect.height) if rect.height > 0 else 1.0

            raw_blocks = page.get_text("blocks") or []
            text_blocks_raw = [
                b for b in raw_blocks if len(b) >= 7 and int(b[6]) == 0 and str(b[4]).strip()
            ]
            text_blocks_raw.sort(key=lambda b: (round(float(b[1]), 1), round(float(b[0]), 1)))

            if text_blocks_raw:
                used_pdf_text = True
                blocks: list[TextBlock] = []
                page_lines: list[str] = []
                for b_idx, b in enumerate(text_blocks_raw):
                    x0, y0, x1, y1, b_text = float(b[0]), float(b[1]), float(b[2]), float(b[3]), str(b[4]).strip()
                    page_lines.append(b_text)
                    blocks.append(
                        TextBlock(
                            page=page_num,
                            block_index=b_idx,
                            text=b_text,
                            source="pdf_text",
                            confidence=1.0,
                            bounding_box=BoundingBox(
                                page=page_num,
                                x=_clamp01(x0 / page_w),
                                y=_clamp01(y0 / page_h),
                                width=_clamp01((x1 - x0) / page_w),
                                height=_clamp01((y1 - y0) / page_h),
                            ),
                        )
                    )
                page_text = "\n".join(page_lines)
                page_spans = _extract_pdf_page_spans(
                    page,
                    page_num=page_num,
                    page_w=page_w,
                    page_h=page_h,
                )
                pages.append(
                    ExtractedPage(
                        page_number=page_num,
                        has_extractable_text=True,
                        text=page_text,
                        normalized_text=normalize_text(page_text, fix_ocr_noise=fix_ocr_noise),
                        blocks=blocks,
                        spans=page_spans,
                        average_confidence=1.0,
                    )
                )
            else:
                pages.append(
                    ExtractedPage(
                        page_number=page_num,
                        has_extractable_text=False,
                        text="",
                        normalized_text="",
                        blocks=[],
                        average_confidence=None,
                    )
                )
    finally:
        doc.close()

    # For pages without digital text, attempt OCR using Phase 1 PDF renderer
    if any(not p.has_extractable_text for p in pages):
        try:
            rendered_pages, _ = process_pdf_bytes(data, dpi=200)
            timeout = _get_ocr_timeout()
            for idx, page_result in enumerate(pages):
                if page_result.has_extractable_text:
                    continue
                ocr_img = rendered_pages[idx].ocr_image
                if ocr_img is None:
                    continue
                try:
                    ocr_text, ocr_blocks, avg_conf = _run_tesseract_ocr(
                        ocr_img,
                        page_number=page_result.page_number,
                        timeout_seconds=timeout,
                    )
                    if ocr_text.strip():
                        used_ocr = True
                        if avg_conf is not None:
                            ocr_confs.append(avg_conf)
                        pages[idx] = ExtractedPage(
                            page_number=page_result.page_number,
                            has_extractable_text=True,
                            text=ocr_text,
                            normalized_text=normalize_text(ocr_text, fix_ocr_noise=fix_ocr_noise),
                            blocks=ocr_blocks,
                            average_confidence=avg_conf,
                        )
                except UploadValidationError as exc:
                    if exc.code == "OCR_UNAVAILABLE":
                        warnings.append(
                            "Scanned PDF page has no extractable digital text and Tesseract OCR is unavailable."
                        )
                        break
                    warnings.append(f"OCR warning on page {page_result.page_number}: {exc.message}")
        except Exception as exc:
            warnings.append(f"Could not render scanned PDF pages for OCR: {exc}")

    if used_pdf_text and used_ocr:
        method = "pymupdf+tesseract_ocr"
    elif used_ocr:
        method = "tesseract_ocr"
    else:
        method = "pymupdf"

    avg_ocr_conf = round(sum(ocr_confs) / len(ocr_confs), 4) if ocr_confs else None
    return pages, method, avg_ocr_conf, warnings


def extract_document_text(
    data: bytes,
    *,
    document_id: str,
    filename: str,
    file_type: SupportedFileType,
    fix_ocr_noise: bool = True,
) -> TextExtractionResponse:
    """Extract original and normalized text from PDF, TXT, PNG, or JPG bytes."""
    if file_type == SupportedFileType.TXT:
        _encoding, raw_text = detect_txt_encoding_and_decode(data)
        cleaned = raw_text.replace("\r\n", "\n").replace("\r", "\n")
        blocks = [
            TextBlock(
                page=1,
                block_index=idx,
                text=line,
                source="txt",
                confidence=1.0,
            )
            for idx, line in enumerate(cleaned.splitlines())
            if line.strip()
        ]
        norm = normalize_text(cleaned, fix_ocr_noise=fix_ocr_noise)
        page = ExtractedPage(
            page_number=1,
            has_extractable_text=bool(cleaned.strip()),
            text=cleaned,
            normalized_text=norm,
            blocks=blocks,
            average_confidence=1.0,
        )
        return TextExtractionResponse(
            document_id=document_id,
            filename=filename,
            file_type=file_type,
            extraction_method="plain_text",
            has_extractable_text=bool(cleaned.strip()),
            page_count=1,
            original_text=cleaned,
            normalized_text=norm,
            pages=[page],
            average_ocr_confidence=None,
        )

    if file_type == SupportedFileType.PDF:
        pages, method, avg_ocr_conf, warnings = _extract_pdf_document(
            data,
            fix_ocr_noise=fix_ocr_noise,
        )
        original_text = "\n\n".join(p.text for p in pages if p.text)
        normalized_text = "\n\n".join(p.normalized_text for p in pages if p.normalized_text)
        return TextExtractionResponse(
            document_id=document_id,
            filename=filename,
            file_type=file_type,
            extraction_method=method,
            has_extractable_text=any(p.has_extractable_text for p in pages),
            page_count=len(pages),
            original_text=original_text,
            normalized_text=normalized_text,
            pages=pages,
            average_ocr_confidence=avg_ocr_conf,
            warnings=warnings,
        )

    # PNG / JPG image OCR
    doc_type = DocumentType(file_type.value)
    _rgb, ocr_array, _info = process_image_bytes(data, doc_type)
    ocr_text, blocks, avg_conf = _run_tesseract_ocr(
        ocr_array,
        page_number=1,
        timeout_seconds=_get_ocr_timeout(),
    )
    norm = normalize_text(ocr_text, fix_ocr_noise=fix_ocr_noise)
    page = ExtractedPage(
        page_number=1,
        has_extractable_text=bool(ocr_text.strip()),
        text=ocr_text,
        normalized_text=norm,
        blocks=blocks,
        average_confidence=avg_conf,
    )
    return TextExtractionResponse(
        document_id=document_id,
        filename=filename,
        file_type=file_type,
        extraction_method="tesseract_ocr",
        has_extractable_text=bool(ocr_text.strip()),
        page_count=1,
        original_text=ocr_text,
        normalized_text=norm,
        pages=[page],
        average_ocr_confidence=avg_conf,
    )
