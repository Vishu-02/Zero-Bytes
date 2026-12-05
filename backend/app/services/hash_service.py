"""SHA-256 hashing, safe UUID file storage, and SQLite hash registry service."""

from __future__ import annotations

import hashlib
import os
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from app.schemas.document import StoredDocumentInfo, SupportedFileType

DEFAULT_SQLITE_DB_PATH = "./data/docuproof.db"
DEFAULT_UPLOAD_STORAGE_DIR = "./uploads"


def get_sqlite_db_path() -> Path:
    """Resolve SQLite database path from SQLITE_DB_PATH env var or default."""
    return Path(os.getenv("SQLITE_DB_PATH", DEFAULT_SQLITE_DB_PATH))


def get_upload_storage_dir() -> Path:
    """Resolve isolated upload storage directory from UPLOAD_STORAGE_DIR env var or default."""
    return Path(os.getenv("UPLOAD_STORAGE_DIR", DEFAULT_UPLOAD_STORAGE_DIR))


def compute_sha256(data: bytes) -> str:
    """Compute lowercase hex SHA-256 digest for raw bytes without modifying them."""
    return hashlib.sha256(data).hexdigest()


def compute_sha256_file(file_path: Path, chunk_size: int = 65536) -> str:
    """Compute SHA-256 digest of a file on disk using read-only streaming."""
    digest = hashlib.sha256()
    with file_path.open("rb") as handle:
        while chunk := handle.read(chunk_size):
            digest.update(chunk)
    return digest.hexdigest()


def store_uploaded_bytes_safely(
    data: bytes,
    file_type: SupportedFileType,
    storage_dir: Optional[Path] = None,
) -> str:
    """Persist uploaded bytes under a generated UUID filename inside an isolated directory.

    Never uses client-supplied filenames on disk, preventing path traversal and
    preserving the original file bytes untouched.
    """
    base_dir = (storage_dir or get_upload_storage_dir()).resolve()
    base_dir.mkdir(parents=True, exist_ok=True)

    stored_filename = f"{uuid.uuid4().hex}.{file_type.value}"
    target_path = (base_dir / stored_filename).resolve()
    if target_path.parent != base_dir:
        raise ValueError("Resolved storage path escaped isolated storage directory.")

    target_path.write_bytes(data)
    return stored_filename


class HashStore:
    """SQLite-backed store associating document IDs with original SHA-256 hashes."""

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
                CREATE TABLE IF NOT EXISTS document_hashes (
                    document_id TEXT PRIMARY KEY,
                    filename TEXT NOT NULL,
                    file_type TEXT NOT NULL,
                    mime_type TEXT NOT NULL,
                    file_size_bytes INTEGER NOT NULL,
                    sha256 TEXT NOT NULL,
                    stored_filename TEXT NOT NULL,
                    uploaded_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_document_hashes_sha256 ON document_hashes(sha256)"
            )
            conn.commit()

    @staticmethod
    def _row_to_record(row: sqlite3.Row) -> StoredDocumentInfo:
        return StoredDocumentInfo(
            document_id=row["document_id"],
            filename=row["filename"],
            file_type=SupportedFileType(row["file_type"]),
            mime_type=row["mime_type"],
            file_size_bytes=int(row["file_size_bytes"]),
            sha256=row["sha256"],
            stored_filename=row["stored_filename"],
            uploaded_at=datetime.fromisoformat(row["uploaded_at"]),
        )

    def save_record(
        self,
        *,
        document_id: str,
        filename: str,
        file_type: SupportedFileType,
        mime_type: str,
        file_size_bytes: int,
        sha256: str,
        stored_filename: str,
        uploaded_at: Optional[datetime] = None,
    ) -> StoredDocumentInfo:
        """Persist a new document_id -> SHA-256 record."""
        timestamp = uploaded_at or datetime.now(timezone.utc)
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO document_hashes (
                    document_id, filename, file_type, mime_type,
                    file_size_bytes, sha256, stored_filename, uploaded_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    document_id,
                    filename,
                    file_type.value,
                    mime_type,
                    file_size_bytes,
                    sha256,
                    stored_filename,
                    timestamp.isoformat(),
                ),
            )
            conn.commit()

        return StoredDocumentInfo(
            document_id=document_id,
            filename=filename,
            file_type=file_type,
            mime_type=mime_type,
            file_size_bytes=file_size_bytes,
            sha256=sha256,
            stored_filename=stored_filename,
            uploaded_at=timestamp,
        )

    def get_by_document_id(self, document_id: str) -> Optional[StoredDocumentInfo]:
        """Look up a stored document hash record by its unique document_id."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM document_hashes WHERE document_id = ?",
                (document_id,),
            ).fetchone()
        return self._row_to_record(row) if row is not None else None

    def find_by_sha256(self, sha256: str) -> list[StoredDocumentInfo]:
        """Find all stored document records matching a given SHA-256 digest."""
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM document_hashes WHERE sha256 = ? ORDER BY uploaded_at ASC",
                (sha256,),
            ).fetchall()
        return [self._row_to_record(row) for row in rows]
