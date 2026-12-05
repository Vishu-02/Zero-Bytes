"""API v1 endpoints for QR code generation and decoding."""

from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.crypto.key_manager import KeyManager
from app.qr.decoder import decode_and_verify_qr
from app.qr.generator import generate_qr_code
from app.qr.schemas import (
    QRDecodeResponse,
    QRGenerateResponse,
    SignedCertificateEnvelope,
)

router = APIRouter(prefix="/qr", tags=["QR"])

_ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg"}
_MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB


def get_key_manager() -> KeyManager:
    """Return the configured KeyManager instance."""
    return KeyManager()


@router.post(
    "/generate",
    response_model=QRGenerateResponse,
    summary="Generate a QR code for a signed certificate envelope",
)
async def generate_qr_endpoint(
    envelope: SignedCertificateEnvelope,
) -> QRGenerateResponse:
    """Serialize a signed certificate envelope and generate a QR code PNG."""
    try:
        output_path, png_b64, envelope_json = generate_qr_code(envelope)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return QRGenerateResponse(
        document_id=envelope.certificate_data.document_id,
        key_id=envelope.key_id,
        qr_image_path=str(output_path),
        qr_image_base64=png_b64,
        envelope_json=envelope_json,
    )


@router.post(
    "/decode",
    response_model=QRDecodeResponse,
    summary="Decode an uploaded QR image and verify its Ed25519 signature",
)
async def decode_qr_endpoint(
    file: UploadFile = File(...),
) -> QRDecodeResponse:
    """Decode an uploaded QR image and verify its Ed25519 signature."""
    filename = file.filename or ""
    ext = Path(filename).suffix.lower()
    if ext not in _ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Allowed extensions: .png, .jpg, .jpeg",
        )

    image_bytes = await file.read()
    if len(image_bytes) > _MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Uploaded file exceeds the 5 MB size limit.",
        )

    return decode_and_verify_qr(image_bytes, get_key_manager())
