"""Supabase Authentication adapter for FastAPI backend."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from supabase import Client, create_client

from app.db.config import get_supabase_service_role_key, get_supabase_url


class AuthServiceError(Exception):
    """Normalized authentication error raised by SupabaseAuthService."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int = 401,
        code: str = "AUTH_ERROR",
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code


@dataclass(frozen=True)
class AuthenticatedIdentity:
    """Verified identity returned after validating credentials or a JWT."""

    user_id: str
    email: str
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None
    expires_in: Optional[int] = None
    expires_at: Optional[int] = None


class SupabaseAuthService:
    """Wraps Supabase Auth operations using server-side credentials."""

    def _get_client(self) -> Client:
        url = get_supabase_url()
        key = get_supabase_service_role_key()
        if not url or not key:
            raise AuthServiceError(
                "Supabase authentication is not configured on the backend.",
                status_code=503,
                code="AUTH_NOT_CONFIGURED",
            )
        return create_client(url, key)

    def sign_in_with_password(self, email: str, password: str) -> AuthenticatedIdentity:
        client = self._get_client()
        try:
            res = client.auth.sign_in_with_password({"email": email, "password": password})
        except Exception as exc:
            msg = str(exc)
            lowered = msg.lower()
            if "invalid login credentials" in lowered or "invalid" in lowered:
                raise AuthServiceError(
                    "Invalid email or password.",
                    status_code=401,
                    code="INVALID_CREDENTIALS",
                ) from exc
            raise AuthServiceError(
                "Authentication service error.",
                status_code=401,
                code="AUTH_FAILED",
            ) from exc

        user = getattr(res, "user", None)
        session = getattr(res, "session", None)
        if user is None or session is None or not getattr(session, "access_token", None):
            raise AuthServiceError(
                "Invalid email or password.",
                status_code=401,
                code="INVALID_CREDENTIALS",
            )

        return AuthenticatedIdentity(
            user_id=str(user.id),
            email=str(user.email or email).lower(),
            access_token=session.access_token,
            refresh_token=getattr(session, "refresh_token", None),
            expires_in=getattr(session, "expires_in", None),
            expires_at=getattr(session, "expires_at", None),
        )

    def validate_access_token(self, access_token: str) -> AuthenticatedIdentity:
        client = self._get_client()
        try:
            res = client.auth.get_user(access_token)
        except Exception as exc:
            raise AuthServiceError(
                "Invalid or expired authentication token.",
                status_code=401,
                code="INVALID_OR_EXPIRED_TOKEN",
            ) from exc

        user = getattr(res, "user", None)
        if user is None or not getattr(user, "id", None):
            raise AuthServiceError(
                "Invalid or expired authentication token.",
                status_code=401,
                code="INVALID_OR_EXPIRED_TOKEN",
            )

        return AuthenticatedIdentity(
            user_id=str(user.id),
            email=str(user.email or "").lower(),
            access_token=access_token,
        )

    def sign_out(self, access_token: str) -> None:
        client = self._get_client()
        try:
            client.auth.admin.sign_out(access_token)
        except Exception:
            # Even if remote session already expired, caller clears local session
            pass

    def send_password_reset(self, email: str) -> None:
        client = self._get_client()
        try:
            client.auth.reset_password_for_email(email)
        except Exception as exc:
            raise AuthServiceError(
                "Unable to send password reset email.",
                status_code=400,
                code="PASSWORD_RESET_FAILED",
            ) from exc

    def create_user(
        self,
        *,
        email: str,
        password: str,
        full_name: str,
        email_confirm: bool = True,
    ) -> AuthenticatedIdentity:
        client = self._get_client()
        try:
            res = client.auth.admin.create_user(
                {
                    "email": email,
                    "password": password,
                    "email_confirm": email_confirm,
                    "user_metadata": {"full_name": full_name},
                }
            )
        except Exception as exc:
            msg = str(exc)
            if "already" in msg.lower() or "exists" in msg.lower():
                raise AuthServiceError(
                    "An account with this email already exists.",
                    status_code=409,
                    code="USER_ALREADY_EXISTS",
                ) from exc
            raise AuthServiceError(
                f"Failed to create user account: {msg}",
                status_code=400,
                code="USER_CREATION_FAILED",
            ) from exc

        user = getattr(res, "user", None)
        if user is None or not getattr(user, "id", None):
            raise AuthServiceError(
                "Failed to create user account.",
                status_code=400,
                code="USER_CREATION_FAILED",
            )

        return AuthenticatedIdentity(
            user_id=str(user.id),
            email=str(user.email or email).lower(),
        )


_default_auth_service = SupabaseAuthService()


def get_auth_service() -> SupabaseAuthService:
    """FastAPI dependency returning the SupabaseAuthService instance."""
    return _default_auth_service
