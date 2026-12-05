"""Database package exports for DocuProof."""

from app.db.config import (
    get_database_config_summary,
    get_database_url,
    get_storage_bucket,
    get_supabase_service_role_key,
    get_supabase_url,
    is_postgres_url,
)
from app.db.models import (
    IssuedDocument,
    Issuer,
    SignatureMetadata,
    TrustedPublicKey,
    UserProfile,
    VerificationDiscrepancy,
    VerificationRecord,
)
from app.db.session import (
    Base,
    check_database_connection,
    create_db_engine,
    get_db,
    get_engine,
    get_session_factory,
    reset_engine,
    session_scope,
)

__all__ = [
    "Base",
    "IssuedDocument",
    "Issuer",
    "SignatureMetadata",
    "TrustedPublicKey",
    "UserProfile",
    "VerificationDiscrepancy",
    "VerificationRecord",
    "check_database_connection",
    "create_db_engine",
    "get_database_config_summary",
    "get_database_url",
    "get_db",
    "get_engine",
    "get_session_factory",
    "get_storage_bucket",
    "get_supabase_service_role_key",
    "get_supabase_url",
    "is_postgres_url",
    "reset_engine",
    "session_scope",
]
