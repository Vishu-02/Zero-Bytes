"""Authentication and role-based access control (RBAC) Pydantic schemas."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field, field_validator


class UserRole(str, Enum):
    """Authoritative server-side user roles for DocuProof."""

    ISSUER = "issuer"
    VERIFIER = "verifier"


class LoginRequest(BaseModel):
    """Email/password login payload."""

    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=6, max_length=256)
    remember_me: bool = False
    requested_role: Optional[UserRole] = Field(
        default=None,
        description="UI login mode selector; never grants a role, only verifies against server-side profile.",
    )

    @field_validator("email", mode="before")
    @classmethod
    def _normalize_email(cls, value: object) -> object:
        return value.strip().lower() if isinstance(value, str) else value


class DirectLoginRequest(BaseModel):
    """Direct role-based demo login payload."""

    role: UserRole = Field(..., description="Role to sign in as ('issuer' or 'verifier').")


class RegisterVerifierRequest(BaseModel):
    """Public self-registration payload (strictly restricted to VERIFIER role)."""

    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=8, max_length=256)
    full_name: str = Field(..., min_length=2, max_length=150)
    role: Optional[str] = Field(
        default=None,
        description="Optional field; attempting to request 'issuer' is rejected with 403.",
    )

    @field_validator("email", mode="before")
    @classmethod
    def _normalize_email(cls, value: object) -> object:
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("full_name", mode="before")
    @classmethod
    def _strip_name(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class ForgotPasswordRequest(BaseModel):
    """Password reset email request."""

    email: str = Field(..., min_length=3, max_length=255)

    @field_validator("email", mode="before")
    @classmethod
    def _normalize_email(cls, value: object) -> object:
        return value.strip().lower() if isinstance(value, str) else value


class AuthUserProfile(BaseModel):
    """Authenticated user profile resolved from server-side database."""

    id: str
    email: str
    full_name: str
    role: UserRole
    institution_id: Optional[str] = None
    institution_name: Optional[str] = None
    is_active: bool = True
    created_at: Optional[datetime] = None


class LoginResponse(BaseModel):
    """Authenticated session response returned on login."""

    access_token: str
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    expires_in: Optional[int] = None
    expires_at: Optional[int] = None
    remember_me: bool = False
    user: AuthUserProfile


class MessageResponse(BaseModel):
    """Simple status message response."""

    message: str
