"""QR code decoding and Ed25519 signature verification integration."""

import json

import cv2
import numpy as np
from pydantic import ValidationError

from app.crypto.key_manager import KeyManager
from app.crypto.signatures import verify_certificate_signature
from app.qr.schemas import QRDecodeResponse, SignedCertificateEnvelope


def decode_qr_image_bytes(image_bytes: bytes) -> str:
    """Decode QR code text from raw image bytes using OpenCV."""
    if not image_bytes:
        raise ValueError("Uploaded image is empty.")

    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    image = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("Invalid or unreadable image file.")

    detector = cv2.QRCodeDetector()
    data, _points, _ = detector.detectAndDecode(image)
    if not data and hasattr(cv2, "QRCodeDetectorAruco"):
        data, _points, _ = cv2.QRCodeDetectorAruco().detectAndDecode(image)
    if not data:
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        candidates = [
            gray,
            cv2.resize(gray, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_NEAREST),
            cv2.resize(gray, None, fx=2.0, fy=2.0, interpolation=cv2.INTER_NEAREST),
        ]
        aruco = cv2.QRCodeDetectorAruco() if hasattr(cv2, "QRCodeDetectorAruco") else None
        for candidate in candidates:
            data, _points, _ = detector.detectAndDecode(candidate)
            if not data and aruco is not None:
                data, _points, _ = aruco.detectAndDecode(candidate)
            if data:
                break
    if not data:
        raise ValueError("No QR code found in the uploaded image.")
    return data


def decode_and_verify_qr(
    image_bytes: bytes,
    key_manager: KeyManager,
) -> QRDecodeResponse:
    """Decode a QR image, validate its envelope, and verify its Ed25519 signature."""
    try:
        raw_text = decode_qr_image_bytes(image_bytes)
    except ValueError as exc:
        return QRDecodeResponse(
            decoded=False,
            signature_valid=False,
            verification_message=str(exc),
        )

    try:
        parsed = json.loads(raw_text)
    except json.JSONDecodeError:
        return QRDecodeResponse(
            decoded=False,
            signature_valid=False,
            verification_message="Decoded QR content is not valid JSON.",
        )

    try:
        envelope = SignedCertificateEnvelope.model_validate(parsed)
    except ValidationError as exc:
        return QRDecodeResponse(
            decoded=False,
            signature_valid=False,
            verification_message=f"QR payload schema validation failed: {exc.errors()[0]['msg']}",
        )

    verification = verify_certificate_signature(
        payload=envelope.certificate_data,
        signature_b64=envelope.signature,
        key_id=envelope.key_id,
        key_manager=key_manager,
    )

    return QRDecodeResponse(
        decoded=True,
        signature_valid=verification.valid,
        document_id=envelope.certificate_data.document_id,
        key_id=envelope.key_id,
        certificate_data=envelope.certificate_data if verification.valid else None,
        verification_message=verification.reason,
    )
