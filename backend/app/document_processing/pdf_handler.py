"""PDF inspection, embedded text extraction, and page rendering using PyMuPDF."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Optional

import numpy as np
import pymupdf

from .image_handler import prepare_image_for_ocr
from .schemas import CorruptedDocumentError, EmptyDocumentError, PageResult

DEFAULT_PDF_RENDER_DPI = 300
MIN_PDF_RENDER_DPI = 72
MAX_PDF_RENDER_DPI = 600


def _normalize_pdf_text(raw_text: str) -> str:
    """Normalize line endings and strip leading/trailing whitespace from extracted PDF text."""
    normalized = raw_text.replace("\r\n", "\n").replace("\r", "\n")
    lines = [line.rstrip() for line in normalized.splitlines()]
    return "\n".join(lines).strip()


def process_pdf_bytes(
    data: bytes,
    *,
    dpi: int = DEFAULT_PDF_RENDER_DPI,
    output_dir: Optional[Path] = None,
    output_prefix: str = "page",
) -> tuple[list[PageResult], dict[str, Any]]:
    """Inspect a PDF, extract embedded digital text, and render all pages as images.

    Args:
        data: Raw PDF file bytes.
        dpi: Resolution in DPI for rendering PDF pages to images.
        output_dir: Optional directory to save rendered PNG page images.
        output_prefix: Filename prefix used when saving rendered pages to ``output_dir``.

    Returns:
        Tuple of (list of PageResult, PDF metadata dict).

    Raises:
        ValueError: If ``dpi`` is outside allowed bounds.
        EmptyDocumentError: If the PDF has zero pages.
        CorruptedDocumentError: If the PDF is encrypted or structurally damaged.
    """
    if not (MIN_PDF_RENDER_DPI <= dpi <= MAX_PDF_RENDER_DPI):
        raise ValueError(f"PDF render DPI must be between {MIN_PDF_RENDER_DPI} and {MAX_PDF_RENDER_DPI}, got {dpi}.")

    doc: Optional[pymupdf.Document] = None
    try:
        try:
            doc = pymupdf.open(stream=data, filetype="pdf")
        except Exception as exc:
            raise CorruptedDocumentError(f"Unable to open PDF document: {exc}") from exc

        if doc.is_encrypted:
            raise CorruptedDocumentError("PDF document is encrypted or password-protected.")

        page_count = len(doc)
        if page_count == 0:
            raise EmptyDocumentError("PDF document contains no pages.")

        raw_meta = doc.metadata or {}
        pdf_metadata: dict[str, Any] = {
            "render_dpi": dpi,
            "page_count": page_count,
            "pdf_format": raw_meta.get("format"),
            "title": raw_meta.get("title") or None,
            "author": raw_meta.get("author") or None,
            "creator": raw_meta.get("creator") or None,
            "producer": raw_meta.get("producer") or None,
        }

        pages: list[PageResult] = []
        for page_index in range(page_count):
            try:
                page = doc.load_page(page_index)
                raw_text = page.get_text("text") or ""
                cleaned_text = _normalize_pdf_text(raw_text)
                has_text = bool(cleaned_text)

                pixmap = page.get_pixmap(dpi=dpi, colorspace=pymupdf.csRGB, alpha=False)
                rgb_array = np.frombuffer(pixmap.samples, dtype=np.uint8).reshape(
                    pixmap.height,
                    pixmap.width,
                    pixmap.n,
                ).copy()
            except Exception as exc:
                raise CorruptedDocumentError(
                    f"Failed to read or render PDF page {page_index + 1}: {exc}"
                ) from exc

            save_path = (
                output_dir / f"{output_prefix}_{page_index + 1}.png"
                if output_dir is not None
                else None
            )
            rgb_norm, ocr_ready, image_info = prepare_image_for_ocr(
                rgb_array,
                dpi=dpi,
                save_path=save_path,
            )

            pages.append(
                PageResult(
                    page_number=page_index + 1,
                    has_embedded_text=has_text,
                    extracted_text=cleaned_text if has_text else None,
                    image_info=image_info,
                    rgb_image=rgb_norm,
                    ocr_image=ocr_ready,
                )
            )

        return pages, pdf_metadata
    finally:
        if doc is not None:
            doc.close()
