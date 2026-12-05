"""FastAPI authentication and Role-Based Access Control (RBAC) dependencies."""

from __future__ import annotations

from collections.abc import Callable

from fastapi import Depends, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.auth.direct_login import verify_direct_access_token
from app.auth.supabase_auth_service import (
    AuthServiceError,
    SupabaseAuthService,
    get_auth_service,
)
from app.db import Issuer, UserProfile, get_db
from app.schemas.auth import AuthUserProfile, UserRole

_bearer_scheme = HTTPBearer(auto_error=False)


def resolve_user_profile(db: Session, user_id: str, email: str) -> AuthUserProfile:
    """Load the authoritative user profile and role from PostgreSQL/SQLite."""
    profile = db.get(UserProfile, user_id)
    if profile is None and email:
        profile = db.query(UserProfile).filter(UserProfile.email == email.lower()).first()

    if profile is None:
        raise AuthServiceError(
            "Authenticated user has no provisioned DocuProof profile.",
            status_code=403,
            code="PROFILE_NOT_FOUND",
        )
    if not profile.is_active:
        raise AuthServiceError(
            "User account is deactivated.",
            status_code=403,
            code="ACCOUNT_INACTIVE",
        )

    institution_name: str | None = None
    if profile.institution_id:
        issuer = db.get(Issuer, profile.institution_id)
        if issuer is not None:
            institution_name = issuer.name

    return AuthUserProfile(
        id=profile.id,
        email=profile.email,
        full_name=profile.full_name,
        role=UserRole(profile.role),
        institution_id=profile.institution_id,
        institution_name=institution_name,
        is_active=profile.is_active,
        created_at=profile.created_at,
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Security(_bearer_scheme),
    auth_service: SupabaseAuthService = Depends(get_auth_service),
    db: Session = Depends(get_db),
) -> AuthUserProfile:
    """Validate the Bearer JWT and return the trusted server-side user profile."""
    if credentials is None or not credentials.credentials:
        raise AuthServiceError(
            "Authentication required. Provide a valid Bearer token.",
            status_code=401,
            code="AUTH_REQUIRED",
        )

    direct_profile = verify_direct_access_token(credentials.credentials)
    if direct_profile is not None:
        return direct_profile

    identity = auth_service.validate_access_token(credentials.credentials)
    return resolve_user_profile(db, identity.user_id, identity.email)


def require_roles(*allowed_roles: UserRole) -> Callable[..., AuthUserProfile]:
    """Return a FastAPI dependency enforcing that the authenticated user holds an allowed role."""

    def _role_guard(
        current_user: AuthUserProfile = Depends(get_current_user),
    ) -> AuthUserProfile:
        if current_user.role not in allowed_roles:
            allowed_list = ", ".join(r.value for r in allowed_roles)
            raise AuthServiceError(
                f"Access denied. Required role: {allowed_list}.",
                status_code=403,
                code="INSUFFICIENT_ROLE",
            )
        return current_user

    return _role_guard
