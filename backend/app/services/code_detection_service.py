"""OCR-independent QR code and barcode detection for PNG, JPG, and multi-page PDFs."""

from __future__ import annotations

import cv2
import numpy as np
import zxingcpp

from app.document_processing import DocumentType, process_image_bytes, process_pdf_bytes
from app.schemas.codes import CodeKind, CodeScanResponse, DetectedCode
from app.schemas.comparison import BoundingBox
from app.schemas.document import SupportedFileType

_SUPPORTED_ZXING_FORMATS = [
    zxingcpp.BarcodeFormat.QRCode,
    zxingcpp.BarcodeFormat.Code128,
    zxingcpp.BarcodeFormat.Code39,
    zxingcpp.BarcodeFormat.EAN13,
    zxingcpp.BarcodeFormat.EAN8,
    zxingcpp.BarcodeFormat.UPCA,
    zxingcpp.BarcodeFormat.PDF417,
]


def _clamp01(value: float) -> float:
    return max(0.0, min(1.0, value))


def _bbox_iou(a: BoundingBox, b: BoundingBox) -> float:
    ax1, ay1, ax2, ay2 = a.x, a.y, a.x + a.width, a.y + a.height
    bx1, by1, bx2, by2 = b.x, b.y, b.x + b.width, b.y + b.height
    inter_x1 = max(ax1, bx1)
    inter_y1 = max(ay1, by1)
    inter_x2 = min(ax2, bx2)
    inter_y2 = min(ay2, by2)
    if inter_x2 <= inter_x1 or inter_y2 <= inter_y1:
        return 0.0
    inter_area = (inter_x2 - inter_x1) * (inter_y2 - inter_y1)
    area_a = max(1e-9, a.width * a.height)
    area_b = max(1e-9, b.width * b.height)
    return inter_area / (area_a + area_b - inter_area)


def _points_to_bbox(
    xs: list[float],
    ys: list[float],
    *,
    page: int,
    img_w: int,
    img_h: int,
) -> tuple[BoundingBox, tuple[int, int]]:
    min_x = max(0.0, min(xs))
    max_x = min(float(img_w), max(xs))
    min_y = max(0.0, min(ys))
    max_y = min(float(img_h), max(ys))
    width_px = max(1, int(round(max_x - min_x)))
    height_px = max(1, int(round(max_y - min_y)))
    bbox = BoundingBox(
        page=page,
        x=_clamp01(min_x / float(img_w)) if img_w > 0 else 0.0,
        y=_clamp01(min_y / float(img_h)) if img_h > 0 else 0.0,
        width=_clamp01(width_px / float(img_w)) if img_w > 0 else 0.0,
        height=_clamp01(height_px / float(img_h)) if img_h > 0 else 0.0,
    )
    return bbox, (width_px, height_px)


def _detect_codes_on_page(rgb_image: np.ndarray, *, page_number: int) -> list[DetectedCode]:
    """Detect and decode QR codes and barcodes on a single RGB page image."""
    img_h, img_w = rgb_image.shape[:2]
    detected: list[DetectedCode] = []

    # 1. Primary multi-format scan via zxing-cpp (QRCode, Code128, Code39, EAN13, EAN8, UPCA, PDF417)
    try:
        zxing_results = zxingcpp.read_barcodes(rgb_image, formats=_SUPPORTED_ZXING_FORMATS)
    except Exception:
        zxing_results = []

    for item in zxing_results:
        fmt_name = item.format.name if hasattr(item.format, "name") else str(item.format)
        is_qr = "qr" in fmt_name.lower()
        code_kind = CodeKind.QR_CODE if is_qr else CodeKind.BARCODE

        pos = item.position
        xs = [float(pos.top_left.x), float(pos.top_right.x), float(pos.bottom_right.x), float(pos.bottom_left.x)]
        ys = [float(pos.top_left.y), float(pos.top_right.y), float(pos.bottom_right.y), float(pos.bottom_left.y)]
        bbox, dims = _points_to_bbox(xs, ys, page=page_number, img_w=img_w, img_h=img_h)

        payload_text = item.text if item.valid and item.text else None
        detected.append(
            DetectedCode(
                code_kind=code_kind,
                format=fmt_name,
                payload=payload_text,
                page=page_number,
                bounding_box=bbox,
                pixel_dimensions=dims,
                readable=bool(payload_text is not None),
                confidence=1.0 if payload_text is not None else 0.0,
                decoder="zxing-cpp",
                warning=None if payload_text is not None else f"Detected {fmt_name} pattern but payload could not be decoded.",
            )
        )

    # 2. Secondary QR check via OpenCV QRCodeDetector (catches damaged/unreadable QR quadrangles)
    bgr_image = cv2.cvtColor(rgb_image, cv2.COLOR_RGB2BGR)
    qr_detector = cv2.QRCodeDetector()
    try:
        retval, decoded_info, points, _ = qr_detector.detectAndDecodeMulti(bgr_image)
    except Exception:
        retval, decoded_info, points = False, (), None

    if retval and points is not None:
        for idx, quad in enumerate(points):
            xs = [float(pt[0]) for pt in quad]
            ys = [float(pt[1]) for pt in quad]
            bbox, dims = _points_to_bbox(xs, ys, page=page_number, img_w=img_w, img_h=img_h)

            # Skip if zxing-cpp already detected an overlapping QR code
            if any(
                existing.code_kind == CodeKind.QR_CODE and _bbox_iou(existing.bounding_box, bbox) > 0.35
                for existing in detected
            ):
                continue

            raw_payload = decoded_info[idx] if idx < len(decoded_info) else ""
            payload_text = raw_payload if raw_payload else None
            detected.append(
                DetectedCode(
                    code_kind=CodeKind.QR_CODE,
                    format="QRCode",
                    payload=payload_text,
                    page=page_number,
                    bounding_box=bbox,
                    pixel_dimensions=dims,
                    readable=bool(payload_text is not None),
                    confidence=0.9 if payload_text is not None else 0.0,
                    decoder="opencv",
                    warning=(
                        None
                        if payload_text is not None
                        else "QR code pattern detected but payload is unreadable or damaged."
                    ),
                )
            )

    return detected


def scan_document_codes(
    data: bytes,
    *,
    document_id: str,
    filename: str,
    file_type: SupportedFileType,
    dpi: int = 300,
) -> CodeScanResponse:
    """Scan all pages of a PDF or image document for QR codes and barcodes without OCR."""
    if file_type == SupportedFileType.TXT:
        return CodeScanResponse(
            document_id=document_id,
            filename=filename,
            file_type=file_type,
            page_count=1,
            total_codes_detected=0,
            qr_count=0,
            barcode_count=0,
            unreadable_count=0,
            codes=[],
            warnings=["Plain-text (.txt) documents do not contain visual QR codes or barcodes."],
        )

    all_codes: list[DetectedCode] = []
    warnings: list[str] = []

    if file_type == SupportedFileType.PDF:
        pages, _meta = process_pdf_bytes(data, dpi=dpi)
        page_count = len(pages)
        for page in pages:
            if page.rgb_image is not None:
                all_codes.extend(_detect_codes_on_page(page.rgb_image, page_number=page.page_number))
    else:
        doc_type = DocumentType(file_type.value)
        rgb_image, _ocr_image, _info = process_image_bytes(data, doc_type)
        page_count = 1
        all_codes.extend(_detect_codes_on_page(rgb_image, page_number=1))

    for code in all_codes:
        if not code.readable and code.warning:
            warnings.append(f"Page {code.page}: {code.warning}")

    qr_count = sum(1 for c in all_codes if c.code_kind == CodeKind.QR_CODE)
    barcode_count = sum(1 for c in all_codes if c.code_kind == CodeKind.BARCODE)
    unreadable_count = sum(1 for c in all_codes if not c.readable)

    return CodeScanResponse(
        document_id=document_id,
        filename=filename,
        file_type=file_type,
        page_count=page_count,
        total_codes_detected=len(all_codes),
        qr_count=qr_count,
        barcode_count=barcode_count,
        unreadable_count=unreadable_count,
        codes=all_codes,
        warnings=warnings,
    )
