"""QR code generation for signed DocuProof certificate envelopes."""

import base64
import io
import json
import re
from pathlib import Path

import qrcode

from app.qr.schemas import SignedCertificateEnvelope

_SAFE_ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]+$")


def serialize_envelope(envelope: SignedCertificateEnvelope) -> str:
    """Serialize a SignedCertificateEnvelope into deterministic compact JSON."""
    data = envelope.model_dump(mode="json")
    return json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def generate_qr_code(
    envelope: SignedCertificateEnvelope,
    output_dir: Path | str | None = None,
) -> tuple[Path, str, str]:
    """Generate a QR code PNG for `envelope` and save it to `output_dir`.

    Returns `(output_path, png_base64, envelope_json)`.
    """
    doc_id = envelope.certificate_data.document_id
    if not _SAFE_ID_PATTERN.match(doc_id):
        raise ValueError(
            "Invalid document_id: must contain only alphanumeric characters, "
            "hyphens, or underscores."
        )

    if output_dir is None:
        output_dir = Path(__file__).resolve().parents[2] / "tmp" / "qr"
    target_dir = Path(output_dir)
    target_dir.mkdir(parents=True, exist_ok=True)

    envelope_json = serialize_envelope(envelope)

    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=4,
    )
    qr.add_data(envelope_json)
    qr.make(fit=True)

    img = qr.make_image(fill_color="black", back_color="white")
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    png_bytes = buffer.getvalue()

    output_path = target_dir / f"{doc_id}.qr.png"
    output_path.write_bytes(png_bytes)

    png_b64 = base64.b64encode(png_bytes).decode("ascii")
    return output_path, png_b64, envelope_json
