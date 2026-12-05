"""Image validation and OCR-readiness preprocessing for DocuProof Phase 1."""

from __future__ import annotations

import io
from pathlib import Path
from typing import Literal, Optional

import cv2
import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

from .schemas import CorruptedDocumentError, DocumentType, PageImageInfo

_EXPECTED_PIL_FORMATS: dict[DocumentType, set[str]] = {
    DocumentType.JPG: {"JPEG"},
    DocumentType.PNG: {"PNG"},
}

DEFAULT_MIN_OCR_WIDTH = 1000
MAX_UPSCALE_FACTOR = 3.0


def _composite_alpha_on_white(image: Image.Image) -> Image.Image:
    """Flatten RGBA/LA/palette-with-transparency images onto a white background."""
    if image.mode in ("RGBA", "LA") or (image.mode == "P" and "transparency" in image.info):
        rgba = image.convert("RGBA")
        background = Image.new("RGB", rgba.size, (255, 255, 255))
        background.paste(rgba, mask=rgba.split()[3])
        return background
    if image.mode != "RGB":
        return image.convert("RGB")
    return image


def _extract_pil_dpi(image: Image.Image) -> Optional[int]:
    """Extract an integer DPI value from Pillow image metadata if present."""
    raw_dpi = image.info.get("dpi")
    if isinstance(raw_dpi, tuple) and len(raw_dpi) >= 1:
        try:
            dpi_val = int(round(float(raw_dpi[0])))
            if 1 <= dpi_val <= 2400:
                return dpi_val
        except (TypeError, ValueError):
            return None
    return None


def load_and_validate_image(data: bytes, expected_type: DocumentType) -> tuple[Image.Image, Optional[int]]:
    """Decode and verify image bytes against the expected document type.

    Args:
        data: Raw image file bytes.
        expected_type: Validated DocumentType (JPG or PNG).

    Returns:
        Tuple of (normalized RGB PIL Image, detected DPI or None).

    Raises:
        CorruptedDocumentError: If the image is truncated, unreadable, or mismatched.
    """
    expected_formats = _EXPECTED_PIL_FORMATS.get(expected_type)
    if not expected_formats:
        raise CorruptedDocumentError(f"Unsupported image type for image handler: {expected_type}")

    try:
        with Image.open(io.BytesIO(data)) as probe:
            detected_format = (probe.format or "").upper()
            if detected_format not in expected_formats:
                raise CorruptedDocumentError(
                    f"Image content format '{detected_format or 'unknown'}' does not match expected '{expected_type.value}'."
                )
            probe.verify()

        with Image.open(io.BytesIO(data)) as decoded:
            decoded.load()
            dpi = _extract_pil_dpi(decoded)
            transposed = ImageOps.exif_transpose(decoded)
            rgb_image = _composite_alpha_on_white(transposed)
            return rgb_image, dpi
    except CorruptedDocumentError:
        raise
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as exc:
        raise CorruptedDocumentError(f"Corrupted or unreadable {expected_type.value.upper()} image: {exc}") from exc


def prepare_image_for_ocr(
    image: Image.Image | np.ndarray,
    *,
    dpi: Optional[int] = None,
    min_width: int = DEFAULT_MIN_OCR_WIDTH,
    apply_contrast_normalization: bool = True,
    denoise_method: Optional[Literal["gaussian", "median", "bilateral"]] = None,
    threshold_method: Optional[Literal["otsu", "adaptive"]] = None,
    save_path: Optional[Path] = None,
    exif_normalized: bool = False,
) -> tuple[np.ndarray, np.ndarray, PageImageInfo]:
    """Convert an image into a normalized RGB array and an OCR-ready grayscale array.

    This prepares image inputs for Phase 2 Tesseract OCR without running OCR itself.

    Args:
        image: Input PIL Image (RGB) or NumPy RGB uint8 array.
        dpi: Known DPI for the image, if available.
        min_width: Minimum target width in pixels for OCR readiness; smaller images are upscaled.
        apply_contrast_normalization: Whether to apply CLAHE contrast normalization.
        save_path: Optional destination path to write the normalized RGB image.
        exif_normalized: Whether EXIF orientation was already normalized on load.

    Returns:
        Tuple of (rgb_array, ocr_ready_grayscale_array, PageImageInfo).
    """
    preprocessing_steps: list[str] = []

    if isinstance(image, Image.Image):
        rgb_pil = _composite_alpha_on_white(image)
        rgb_array = np.asarray(rgb_pil, dtype=np.uint8).copy()
        if exif_normalized:
            preprocessing_steps.append("exif_orientation_normalized")
        preprocessing_steps.append("rgb_normalized")
    elif isinstance(image, np.ndarray):
        if image.ndim == 2:
            rgb_array = cv2.cvtColor(image, cv2.COLOR_GRAY2RGB)
            preprocessing_steps.append("gray_to_rgb_normalized")
        elif image.ndim == 3 and image.shape[2] == 3:
            rgb_array = np.ascontiguousarray(image, dtype=np.uint8)
            preprocessing_steps.append("rgb_normalized")
        elif image.ndim == 3 and image.shape[2] == 4:
            rgb_array = cv2.cvtColor(image, cv2.COLOR_RGBA2RGB)
            preprocessing_steps.append("rgba_to_rgb_normalized")
        else:
            raise CorruptedDocumentError(f"Unexpected image array shape: {image.shape}")
    else:
        raise TypeError(f"Unsupported image input type: {type(image)!r}")

    height, width, channels = rgb_array.shape
    if width < 1 or height < 1:
        raise CorruptedDocumentError("Image has invalid zero dimensions.")

    ocr_gray = cv2.cvtColor(rgb_array, cv2.COLOR_RGB2GRAY)
    preprocessing_steps.append("grayscale_conversion")

    if min_width > 0 and ocr_gray.shape[1] < min_width:
        scale = min(min_width / float(ocr_gray.shape[1]), MAX_UPSCALE_FACTOR)
        if scale > 1.0:
            new_w = max(1, int(round(ocr_gray.shape[1] * scale)))
            new_h = max(1, int(round(ocr_gray.shape[0] * scale)))
            ocr_gray = cv2.resize(ocr_gray, (new_w, new_h), interpolation=cv2.INTER_CUBIC)
            preprocessing_steps.append("upscaled_for_ocr")

    if apply_contrast_normalization:
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        ocr_gray = clahe.apply(ocr_gray)
        preprocessing_steps.append("clahe_contrast_normalization")

    if denoise_method == "gaussian":
        ocr_gray = cv2.GaussianBlur(ocr_gray, (3, 3), 0)
        preprocessing_steps.append("denoise_gaussian")
    elif denoise_method == "median":
        ocr_gray = cv2.medianBlur(ocr_gray, 3)
        preprocessing_steps.append("denoise_median")
    elif denoise_method == "bilateral":
        ocr_gray = cv2.bilateralFilter(ocr_gray, 9, 75, 75)
        preprocessing_steps.append("denoise_bilateral")
    elif denoise_method is not None:
        raise ValueError(f"Unsupported denoise_method: {denoise_method}")

    if threshold_method == "otsu":
        _, ocr_gray = cv2.threshold(ocr_gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        preprocessing_steps.append("threshold_otsu")
    elif threshold_method == "adaptive":
        ocr_gray = cv2.adaptiveThreshold(
            ocr_gray,
            255,
            cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
            cv2.THRESH_BINARY,
            11,
            2,
        )
        preprocessing_steps.append("threshold_adaptive")
    elif threshold_method is not None:
        raise ValueError(f"Unsupported threshold_method: {threshold_method}")

    saved_path_str: Optional[str] = None
    if save_path is not None:
        save_path.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(rgb_array).save(save_path, format="PNG")
        saved_path_str = str(save_path)

    info = PageImageInfo(
        width=int(width),
        height=int(height),
        dpi=dpi,
        color_mode="RGB",
        channels=int(channels),
        ocr_ready_shape=tuple(int(dim) for dim in ocr_gray.shape),
        preprocessing_applied=preprocessing_steps,
        saved_path=saved_path_str,
    )
    return rgb_array, ocr_gray, info


def process_image_bytes(
    data: bytes,
    expected_type: DocumentType,
    *,
    output_dir: Optional[Path] = None,
    output_stem: str = "page_1",
) -> tuple[np.ndarray, np.ndarray, PageImageInfo]:
    """Validate and prepare an uploaded JPG or PNG image for Phase 2 OCR."""
    rgb_pil, dpi = load_and_validate_image(data, expected_type)
    save_path = (output_dir / f"{output_stem}.png") if output_dir is not None else None
    return prepare_image_for_ocr(
        rgb_pil,
        dpi=dpi,
        save_path=save_path,
        exif_normalized=True,
    )
