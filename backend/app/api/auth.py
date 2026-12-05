"""FastAPI authentication endpoints backed by Supabase Auth and user_profiles RBAC."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user, resolve_user_profile
from app.auth.direct_login import (
    build_direct_profile,
    create_direct_access_token,
    is_direct_login_enabled,
)
from app.auth.supabase_auth_service import (
    AuthServiceError,
    SupabaseAuthService,
    get_auth_service,
)
from app.db import UserProfile, get_db
from app.schemas.auth import (
    AuthUserProfile,
    DirectLoginRequest,
    ForgotPasswordRequest,
    LoginRequest,
    LoginResponse,
    MessageResponse,
    RegisterVerifierRequest,
    UserRole,
)

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])
_bearer = HTTPBearer(auto_error=False)


@router.post(
    "/login",
    response_model=LoginResponse,
    status_code=status.HTTP_200_OK,
    summary="Authenticate with email and password and resolve server-side role",
)
async def login(
    payload: LoginRequest,
    auth_service: SupabaseAuthService = Depends(get_auth_service),
    db: Session = Depends(get_db),
) -> LoginResponse:
    identity = auth_service.sign_in_with_password(payload.email, payload.password)
    profile = resolve_user_profile(db, identity.user_id, identity.email)

    # Never trust frontend-selected role to elevate privileges; reject if mode mismatches.
    if payload.requested_role is not None and profile.role != payload.requested_role:
        raise AuthServiceError(
            f"Account is assigned role '{profile.role.value}' and cannot log in as '{payload.requested_role.value}'.",
            status_code=403,
            code="ROLE_MISMATCH",
        )

    assert identity.access_token is not None
    return LoginResponse(
        access_token=identity.access_token,
        refresh_token=identity.refresh_token,
        expires_in=identity.expires_in,
        expires_at=identity.expires_at,
        remember_me=payload.remember_me,
        user=profile,
    )


@router.post(
    "/direct-login",
    response_model=LoginResponse,
    status_code=status.HTTP_200_OK,
    summary="Direct 1-click login for Issuer or Verifier role (when enabled)",
)
async def direct_login(payload: DirectLoginRequest) -> LoginResponse:
    if not is_direct_login_enabled():
        raise AuthServiceError(
            "Direct login is disabled on this server.",
            status_code=403,
            code="DIRECT_LOGIN_DISABLED",
        )
    token, expires_in, expires_at = create_direct_access_token(payload.role)
    return LoginResponse(
        access_token=token,
        refresh_token=None,
        expires_in=expires_in,
        expires_at=expires_at,
        remember_me=True,
        user=build_direct_profile(payload.role),
    )


@router.post(
    "/register",
    response_model=AuthUserProfile,
    status_code=status.HTTP_201_CREATED,
    summary="Public verifier registration (issuer role cannot be self-assigned)",
)
async def register_verifier(
    payload: RegisterVerifierRequest,
    auth_service: SupabaseAuthService = Depends(get_auth_service),
    db: Session = Depends(get_db),
) -> AuthUserProfile:
    if payload.role is not None and payload.role.strip().lower() != UserRole.VERIFIER.value:
        raise AuthServiceError(
            "Issuer accounts cannot be created via public signup. Contact an authorised administrator.",
            status_code=403,
            code="ISSUER_SELF_SIGNUP_FORBIDDEN",
        )

    identity = auth_service.create_user(
        email=payload.email,
        password=payload.password,
        full_name=payload.full_name,
        email_confirm=True,
    )
    record = UserProfile(
        id=identity.user_id,
        email=identity.email,
        full_name=payload.full_name,
        role=UserRole.VERIFIER.value,
        institution_id=None,
        is_active=True,
    )
    db.add(record)
    db.flush()
    return resolve_user_profile(db, record.id, record.email)


@router.post(
    "/logout",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Terminate current authenticated session",
)
async def logout(
    credentials: HTTPAuthorizationCredentials | None = Security(_bearer),
    _current_user: AuthUserProfile = Depends(get_current_user),
    auth_service: SupabaseAuthService = Depends(get_auth_service),
) -> MessageResponse:
    if credentials and credentials.credentials:
        auth_service.sign_out(credentials.credentials)
    return MessageResponse(message="Logged out successfully.")


@router.post(
    "/forgot-password",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Request password reset email via Supabase Auth",
)
async def forgot_password(
    payload: ForgotPasswordRequest,
    auth_service: SupabaseAuthService = Depends(get_auth_service),
) -> MessageResponse:
    auth_service.send_password_reset(payload.email)
    return MessageResponse(
        message="If an account exists for that email, a password reset link has been sent."
    )


@router.get(
    "/me",
    response_model=AuthUserProfile,
    status_code=status.HTTP_200_OK,
    summary="Return the authenticated user's trusted server-side profile and role",
)
async def get_me(
    current_user: AuthUserProfile = Depends(get_current_user),
) -> AuthUserProfile:
    return current_user
