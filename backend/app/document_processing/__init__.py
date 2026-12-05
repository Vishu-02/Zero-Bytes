"""DocuProof Phase 1: Document Processing module."""

from .image_handler import load_and_validate_image, prepare_image_for_ocr, process_image_bytes
from .pdf_handler import DEFAULT_PDF_RENDER_DPI, process_pdf_bytes
from .processor import (
    DEFAULT_MAX_FILE_SIZE_BYTES,
    detect_magic_type,
    process_document_bytes,
    process_document_file,
    sanitize_filename,
    validate_document_bytes,
)
from .schemas import (
    CorruptedDocumentError,
    DocumentProcessingError,
    DocumentProcessingResult,
    DocumentSizeError,
    DocumentType,
    EmptyDocumentError,
    PageImageInfo,
    PageResult,
    ProcessingStatus,
    UnsupportedDocumentError,
)

__all__ = [
    "CorruptedDocumentError",
    "DEFAULT_MAX_FILE_SIZE_BYTES",
    "DEFAULT_PDF_RENDER_DPI",
    "DocumentProcessingError",
    "DocumentProcessingResult",
    "DocumentSizeError",
    "DocumentType",
    "EmptyDocumentError",
    "PageImageInfo",
    "PageResult",
    "ProcessingStatus",
    "UnsupportedDocumentError",
    "detect_magic_type",
    "load_and_validate_image",
    "prepare_image_for_ocr",
    "process_document_bytes",
    "process_document_file",
    "process_image_bytes",
    "process_pdf_bytes",
    "sanitize_filename",
    "validate_document_bytes",
]
