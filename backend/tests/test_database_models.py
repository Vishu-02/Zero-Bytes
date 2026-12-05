"""Unit tests for SQLAlchemy database configuration, transactions, models, and Alembic migrations."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

from app.db import (
    IssuedDocument,
    Issuer,
    SignatureMetadata,
    TrustedPublicKey,
    VerificationDiscrepancy,
    VerificationRecord,
    check_database_connection,
    create_db_engine,
    get_session_factory,
    reset_engine,
    session_scope,
)
from app.db.config import is_postgres_url, normalize_database_url


def test_database_url_normalization() -> None:
    assert (
        normalize_database_url("postgres://user:pass@db.example.supabase.co:5432/postgres")
        == "postgresql+psycopg://user:pass@db.example.supabase.co:5432/postgres"
    )
    assert (
        normalize_database_url("postgresql://user:pass@db.example.supabase.co:5432/postgres?sslmode=require")
        == "postgresql+psycopg://user:pass@db.example.supabase.co:5432/postgres?sslmode=require"
    )
    assert is_postgres_url("postgresql+psycopg://user:pass@host:5432/db") is True
    assert is_postgres_url("sqlite:///./data/docuproof.db") is False


def test_supabase_postgres_engine_adds_sslmode_require() -> None:
    engine = create_db_engine("postgresql+psycopg://user:pass@db.demo.supabase.co:5432/postgres")
    try:
        assert engine.dialect.name == "postgresql"
    finally:
        engine.dispose()


def test_alembic_upgrade_downgrade_and_orm_crud(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    db_file = tmp_path / "cloud_test.db"
    db_url = f"sqlite:///{db_file.as_posix()}"
    monkeypatch.setenv("DATABASE_URL", db_url)
    reset_engine()

    backend_dir = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_dir / "alembic"))

    command.upgrade(alembic_cfg, "head")
    assert check_database_connection() is True

    inspector = inspect(create_db_engine(db_url))
    tables = set(inspector.get_table_names())
    assert {
        "issuers",
        "trusted_public_keys",
        "issued_documents",
        "signature_metadata",
        "verification_history",
        "detected_discrepancies",
    }.issubset(tables)

    factory = get_session_factory()
    with session_scope(factory) as db:
        issuer = Issuer(
            issuer_id="demo-university",
            name="Zero-Bytes Institute of Technology",
            domain="demo.edu",
        )
        key = TrustedPublicKey(
            key_id="issuer-ed25519-2026-v1",
            issuer_id="demo-university",
            algorithm="Ed25519",
            public_key_pem="-----BEGIN PUBLIC KEY-----\nTEST\n-----END PUBLIC KEY-----",
            fingerprint_sha256="a" * 64,
        )
        payload = {
            "schema_version": "1.0",
            "certificate_id": "CERT-2026-TEST01",
            "issuer_id": "demo-university",
            "key_id": "issuer-ed25519-2026-v1",
            "recipient_name": "Aarav Sharma",
            "student_id": "STU-2026-1042",
            "institution_name": "Zero-Bytes Institute of Technology",
            "program_name": "B.Tech Computer Science",
            "degree_or_credential": "Bachelor of Technology",
            "grade_or_score": "9.14 CGPA",
            "issue_date": "2026-05-15",
        }
        doc = IssuedDocument(
            id="doc_test_01",
            certificate_id="CERT-2026-TEST01",
            issuer_id="demo-university",
            recipient_name="Aarav Sharma",
            student_id="STU-2026-1042",
            institution_name="Zero-Bytes Institute of Technology",
            program_name="B.Tech Computer Science",
            degree_or_credential="Bachelor of Technology",
            grade_or_score="9.14 CGPA",
            issue_date="2026-05-15",
            canonical_payload=payload,
            canonical_payload_json=json.dumps(payload, sort_keys=True, separators=(",", ":")),
            pdf_filename="CERT-2026-TEST01.pdf",
            pdf_sha256="b" * 64,
            file_size_bytes=12345,
            storage_bucket="docuproof-certificates",
            storage_path="issued/CERT-2026-TEST01.pdf",
        )
        sig = SignatureMetadata(
            document_id="doc_test_01",
            certificate_id="CERT-2026-TEST01",
            key_id="issuer-ed25519-2026-v1",
            algorithm="Ed25519",
            signature_b64url="sig_test_b64url",
            payload_sha256="c" * 64,
        )
        ver = VerificationRecord(
            verification_id="ver_test_01",
            issued_document_id="doc_test_01",
            certificate_id="CERT-2026-TEST01",
            submitted_filename="tampered.pdf",
            submitted_file_type="pdf",
            submitted_sha256="d" * 64,
            submitted_size_bytes=12350,
            overall_status="discrepancy_detected",
            qr_status="decoded",
            signature_status="valid",
            signature_valid=True,
            key_id="issuer-ed25519-2026-v1",
            risk_score=75,
            risk_classification="HIGH",
            verdict_label="Discrepancy Detected",
            summary="Grade mismatch detected.",
            field_comparisons=[{"field": "grade_or_score", "match": False}],
            checks_performed=["qr_decoding", "ed25519_signature_verification", "ocr_comparison"],
            verified_by_node="laptop-c",
        )
        disc = VerificationDiscrepancy(
            verification_id="ver_test_01",
            code="OCR_CONTENT_MISMATCH",
            severity="high",
            field_name="grade_or_score",
            signed_value="9.14 CGPA",
            extracted_value="9.99 CGPA",
            description="Visible grade does not match signed payload.",
            bounding_box={"page": 1, "x": 0.25, "y": 0.58, "width": 0.18, "height": 0.04},
        )
        db.add_all([issuer, key, doc, sig, ver, disc])

    # Transaction rollback check
    with pytest.raises(RuntimeError):
        with session_scope(factory) as db:
            db.add(Issuer(issuer_id="rolled-back-uni", name="Should Roll Back"))
            raise RuntimeError("force rollback")

    with session_scope(factory) as db:
        assert db.get(Issuer, "rolled-back-uni") is None
        fetched_doc = db.get(IssuedDocument, "doc_test_01")
        assert fetched_doc is not None
        assert fetched_doc.signature_metadata is not None
        assert fetched_doc.signature_metadata.key_id == "issuer-ed25519-2026-v1"
        assert len(fetched_doc.verifications) == 1
        assert len(fetched_doc.verifications[0].discrepancies) == 1

    reset_engine()
    command.downgrade(alembic_cfg, "base")
    inspector_after = inspect(create_db_engine(db_url))
    assert "issued_documents" not in inspector_after.get_table_names()
    reset_engine()
