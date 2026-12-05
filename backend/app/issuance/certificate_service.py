"""Certificate issuance service: canonical signing, QR embedding, PDF generation, and registry."""

from __future__ import annotations

import base64
import io
import json
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import pymupdf
import qrcode

from app.crypto.ed25519_service import (
    get_active_key_id,
    get_issuer_id,
    sign_canonical_payload,
)
from app.schemas.certificates import (
    CanonicalCertificatePayload,
    IssueCertificateRequest,
    IssueCertificateResponse,
)
from app.schemas.document import SupportedFileType
from app.services.hash_service import (
    HashStore,
    compute_sha256,
    get_sqlite_db_path,
    store_uploaded_bytes_safely,
)


class IssuedCertificateStore:
    """SQLite registry mapping certificate_id to its trusted issued document_id and signature."""

    def __init__(self, db_path: Optional[Path] = None) -> None:
        self.db_path = db_path or get_sqlite_db_path()
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS issued_certificates (
                    certificate_id TEXT PRIMARY KEY,
                    document_id TEXT NOT NULL,
                    key_id TEXT NOT NULL,
                    signature TEXT NOT NULL,
                    canonical_payload_json TEXT NOT NULL,
                    sha256 TEXT NOT NULL,
                    issued_at TEXT NOT NULL
                )
                """
            )
            conn.commit()

    def save_issued(
        self,
        *,
        certificate_id: str,
        document_id: str,
        key_id: str,
        signature: str,
        canonical_payload_json: str,
        sha256: str,
    ) -> None:
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO issued_certificates (
                    certificate_id, document_id, key_id, signature,
                    canonical_payload_json, sha256, issued_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    certificate_id,
                    document_id,
                    key_id,
                    signature,
                    canonical_payload_json,
                    sha256,
                    now_iso,
                ),
            )
            conn.commit()

    def get_by_certificate_id(self, certificate_id: str) -> Optional[dict[str, str]]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM issued_certificates WHERE certificate_id = ?",
                (certificate_id,),
            ).fetchone()
        return dict(row) if row is not None else None


def _render_qr_png_bytes(envelope_json: str) -> bytes:
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=8,
        border=4,
    )
    qr.add_data(envelope_json)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white").convert("RGB")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _render_certificate_pdf(
    payload: CanonicalCertificatePayload,
    qr_png_bytes: bytes,
) -> bytes:
    """Render an A4 PDF certificate containing visible human-readable fields and the signed QR."""
    doc = pymupdf.open()
    try:
        page = doc.new_page(width=595, height=842)
        # Decorative border
        page.draw_rect(pymupdf.Rect(32, 32, 563, 810), color=(0.12, 0.25, 0.45), width=2)
        page.draw_rect(pymupdf.Rect(40, 40, 555, 802), color=(0.55, 0.65, 0.78), width=0.8)

        page.insert_text(
            (72, 95),
            payload.institution_name.upper(),
            fontname="hebo",
            fontsize=15,
            color=(0.1, 0.2, 0.38),
        )
        page.insert_text(
            (72, 130),
            "OFFICIAL ACADEMIC CERTIFICATE",
            fontname="hebo",
            fontsize=20,
            color=(0.05, 0.05, 0.08),
        )

        lines = [
            f"Certificate ID: {payload.certificate_id}",
            f"Recipient Name: {payload.recipient_name}",
            f"Student ID: {payload.student_id}",
            f"Degree / Credential: {payload.degree_or_credential}",
            f"Program Name: {payload.program_name}",
            f"Grade / Score: {payload.grade_or_score}",
            f"Issue Date: {payload.issue_date}",
            f"Issuer ID: {payload.issuer_id}",
            f"Signing Key ID: {payload.key_id}",
        ]
        y_pos = 190
        for line in lines:
            page.insert_text((72, y_pos), line, fontname="helv", fontsize=12, color=(0.1, 0.1, 0.1))
            y_pos += 30

        # Embed QR code cleanly in lower-right area
        qr_rect = pymupdf.Rect(355, 520, 525, 690)
        page.insert_image(qr_rect, stream=qr_png_bytes)
        page.insert_text(
            (355, 708),
            "Scan to verify Ed25519 signature",
            fontname="helv",
            fontsize=9,
            color=(0.35, 0.35, 0.4),
        )

        doc.set_metadata(
            {
                "title": f"{payload.degree_or_credential} - {payload.recipient_name}",
                "author": payload.institution_name,
                "subject": f"Certificate {payload.certificate_id}",
                "creator": "DocuProof Issuance Engine",
            }
        )
        return doc.tobytes()
    finally:
        doc.close()


def issue_signed_certificate(request: IssueCertificateRequest) -> IssueCertificateResponse:
    """Issue a signed PDF certificate, store its trusted record, and return base64 PDF."""
    year = request.issue_date[:4]
    cert_id = (request.certificate_id or "").strip() or f"CERT-{year}-{uuid.uuid4().hex[:6].upper()}"
    key_id = get_active_key_id()
    issuer_id = get_issuer_id()

    payload = CanonicalCertificatePayload(
        schema_version="1.0",
        certificate_id=cert_id,
        issuer_id=issuer_id,
        key_id=key_id,
        recipient_name=request.recipient_name,
        student_id=request.student_id,
        institution_name=request.institution_name,
        program_name=request.program_name,
        degree_or_credential=request.degree_or_credential,
        grade_or_score=request.grade_or_score,
        issue_date=request.issue_date,
    )
    payload_dict = payload.model_dump()
    signature, used_key_id = sign_canonical_payload(payload_dict)

    envelope = {
        "payload": payload_dict,
        "algorithm": "Ed25519",
        "signature": signature,
    }
    envelope_json = json.dumps(envelope, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    qr_png = _render_qr_png_bytes(envelope_json)
    pdf_bytes = _render_certificate_pdf(payload, qr_png)

    # Persist issued PDF as a trusted reference document in HashStore + IssuedCertificateStore
    doc_id = f"doc_{uuid.uuid4().hex[:12]}"
    sha256_hex = compute_sha256(pdf_bytes)
    pdf_filename = f"{cert_id}.pdf"
    stored_filename = store_uploaded_bytes_safely(pdf_bytes, SupportedFileType.PDF)

    HashStore().save_record(
        document_id=doc_id,
        filename=pdf_filename,
        file_type=SupportedFileType.PDF,
        mime_type="application/pdf",
        file_size_bytes=len(pdf_bytes),
        sha256=sha256_hex,
        stored_filename=stored_filename,
    )
    IssuedCertificateStore().save_issued(
        certificate_id=cert_id,
        document_id=doc_id,
        key_id=used_key_id,
        signature=signature,
        canonical_payload_json=json.dumps(payload_dict, sort_keys=True, separators=(",", ":")),
        sha256=sha256_hex,
    )

    return IssueCertificateResponse(
        certificate_id=cert_id,
        key_id=used_key_id,
        algorithm="Ed25519",
        signature=signature,
        canonical_payload=payload,
        pdf_filename=pdf_filename,
        pdf_mime_type="application/pdf",
        pdf_base64=base64.b64encode(pdf_bytes).decode("ascii"),
    )
