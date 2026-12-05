"""Authentication and RBAC package exports."""

from app.auth.dependencies import get_current_user, require_roles, resolve_user_profile
from app.auth.supabase_auth_service import (
    AuthenticatedIdentity,
    AuthServiceError,
    SupabaseAuthService,
    get_auth_service,
)

__all__ = [
    "AuthenticatedIdentity",
    "AuthServiceError",
    "SupabaseAuthService",
    "get_auth_service",
    "get_current_user",
    "require_roles",
    "resolve_user_profile",
]
