"""ReportLab landscape PDF certificate generator with embedded QR code."""

import io
import uuid
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from app.schemas.certificate import CertificatePayload


def generate_certificate_pdf(
    payload: CertificatePayload,
    qr_png_bytes: bytes,
    output_dir: Path | str | None = None,
) -> tuple[Path, bytes]:
    """Render a landscape PDF certificate embedding `qr_png_bytes`.

    Returns `(pdf_path, pdf_bytes)` without overwriting existing files.
    """
    if output_dir is None:
        output_dir = Path(__file__).resolve().parents[2] / "tmp" / "certificates"
    target_dir = Path(output_dir)
    target_dir.mkdir(parents=True, exist_ok=True)

    pdf_path = target_dir / f"{payload.document_id}.pdf"
    if pdf_path.exists():
        pdf_path = target_dir / f"{payload.document_id}_{uuid.uuid4().hex[:6]}.pdf"

    buffer = io.BytesIO()
    page_width, page_height = landscape(A4)
    c = canvas.Canvas(buffer, pagesize=(page_width, page_height))

    # Outer and inner borders
    margin = 36
    c.setStrokeColor(colors.HexColor("#1E3A5F"))
    c.setLineWidth(3)
    c.rect(margin, margin, page_width - 2 * margin, page_height - 2 * margin)
    c.setLineWidth(1)
    c.rect(
        margin + 8,
        margin + 8,
        page_width - 2 * (margin + 8),
        page_height - 2 * (margin + 8),
    )

    center_x = page_width / 2

    # Institution heading
    c.setFillColor(colors.HexColor("#1E3A5F"))
    c.setFont("Helvetica-Bold", 18)
    c.drawCentredString(center_x, page_height - 95, payload.institution_name.upper())

    # Certificate title
    c.setFillColor(colors.HexColor("#0F172A"))
    c.setFont("Helvetica-Bold", 28)
    c.drawCentredString(center_x, page_height - 145, "CERTIFICATE OF ACHIEVEMENT")

    # Subtitle
    c.setFillColor(colors.HexColor("#475569"))
    c.setFont("Helvetica", 13)
    c.drawCentredString(center_x, page_height - 185, "This is to certify that")

    # Student name
    c.setFillColor(colors.HexColor("#1E3A5F"))
    c.setFont("Helvetica-Bold", 26)
    c.drawCentredString(center_x, page_height - 225, payload.student_name)

    # Course / event
    c.setFillColor(colors.HexColor("#334155"))
    c.setFont("Helvetica", 13)
    c.drawCentredString(
        center_x, page_height - 265, "has successfully completed the requirements for"
    )
    c.setFont("Helvetica-Bold", 16)
    c.drawCentredString(center_x, page_height - 295, payload.course)

    # Grade
    c.setFont("Helvetica", 13)
    c.drawCentredString(center_x, page_height - 330, f"Grade / Standing: {payload.grade}")

    # Metadata footer (left)
    left_x = margin + 32
    c.setFillColor(colors.HexColor("#475569"))
    c.setFont("Helvetica", 10)
    c.drawString(left_x, margin + 70, f"Document ID: {payload.document_id}")
    c.drawString(left_x, margin + 52, f"Issue Date: {payload.issue_date.isoformat()}")
    c.drawString(left_x, margin + 34, f"Signing Key ID: {payload.key_id}")

    # Embedded QR code (bottom right)
    qr_size = 115
    qr_x = page_width - margin - qr_size - 28
    qr_y = margin + 32
    qr_image = ImageReader(io.BytesIO(qr_png_bytes))
    c.drawImage(qr_image, qr_x, qr_y, width=qr_size, height=qr_size)
    c.setFont("Helvetica", 8)
    c.drawCentredString(qr_x + qr_size / 2, qr_y - 12, "Scan to Verify (Ed25519)")

    c.showPage()
    c.save()

    pdf_bytes = buffer.getvalue()
    pdf_path.write_bytes(pdf_bytes)
    return pdf_path, pdf_bytes
