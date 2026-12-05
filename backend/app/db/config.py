"""Database and Supabase Storage configuration helpers."""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

DEFAULT_SQLITE_DB_PATH = "./data/docuproof.db"
DEFAULT_STORAGE_BUCKET = "docuproof-certificates"


def load_project_env() -> None:
    """Load local .env files without overwriting already-exported environment variables."""
    backend_dir = Path(__file__).resolve().parents[2]
    repo_root = backend_dir.parent
    for candidate in (backend_dir / ".env", repo_root / ".env"):
        if candidate.is_file():
            load_dotenv(candidate, override=False)


def normalize_database_url(raw_url: str) -> str:
    """Normalize PostgreSQL URLs to SQLAlchemy's psycopg v3 dialect."""
    cleaned = raw_url.strip()
    if cleaned.startswith("postgres://"):
        return "postgresql+psycopg://" + cleaned[len("postgres://") :]
    if cleaned.startswith("postgresql://"):
        return "postgresql+psycopg://" + cleaned[len("postgresql://") :]
    return cleaned


def get_database_url() -> str:
    """Resolve DATABASE_URL (Supabase PostgreSQL) or fall back to local SQLite."""
    load_project_env()
    raw = os.getenv("DATABASE_URL", "").strip()
    if raw:
        return normalize_database_url(raw)
    sqlite_path = Path(os.getenv("SQLITE_DB_PATH", DEFAULT_SQLITE_DB_PATH))
    return f"sqlite:///{sqlite_path.as_posix()}"


def is_postgres_url(url: str) -> bool:
    """Return True when the SQLAlchemy URL targets PostgreSQL."""
    return url.startswith("postgresql")


def get_supabase_url() -> str:
    load_project_env()
    return os.getenv("SUPABASE_URL", "").strip()


def get_supabase_service_role_key() -> str:
    load_project_env()
    return (
        os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        or os.getenv("SUPABASE_SECRET_KEY", "").strip()
    )


def get_storage_bucket() -> str:
    load_project_env()
    return os.getenv("STORAGE_BUCKET", DEFAULT_STORAGE_BUCKET).strip() or DEFAULT_STORAGE_BUCKET


@lru_cache(maxsize=1)
def get_database_config_summary() -> dict[str, object]:
    """Return non-secret configuration readiness flags for diagnostics."""
    url = get_database_url()
    return {
        "database_backend": "postgresql" if is_postgres_url(url) else "sqlite",
        "database_url_configured": bool(os.getenv("DATABASE_URL", "").strip()),
        "supabase_url_configured": bool(get_supabase_url()),
        "supabase_service_role_configured": bool(get_supabase_service_role_key()),
        "storage_bucket": get_storage_bucket(),
    }
