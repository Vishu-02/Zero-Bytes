"""Temporary direct-login token issuance and verification for both roles."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time
from typing import Optional

from app.schemas.auth import AuthUserProfile, UserRole

DIRECT_TOKEN_PREFIX = "dp_direct."
DIRECT_TOKEN_TTL_SECONDS = 86400


def is_direct_login_enabled() -> bool:
    """Return True unless ENABLE_DIRECT_LOGIN is explicitly disabled."""
    raw = os.getenv("ENABLE_DIRECT_LOGIN", "true").strip().lower()
    return raw not in {"0", "false", "no", "off"}


def _get_signing_secret() -> bytes:
    secret = (
        os.getenv("DIRECT_LOGIN_SECRET", "").strip()
        or os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        or "docuproof-direct-login-dev-secret"
    )
    return secret.encode("utf-8")


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def build_direct_profile(role: UserRole) -> AuthUserProfile:
    """Build a deterministic demo profile for direct login."""
    if role == UserRole.ISSUER:
        return AuthUserProfile(
            id="direct-issuer-demo",
            email="issuer@docuproof.local",
            full_name="Demo Issuer",
            role=UserRole.ISSUER,
            institution_id=os.getenv("ISSUER_ID", "demo-university").strip() or "demo-university",
            institution_name="Zero-Bytes Institute of Technology",
            is_active=True,
        )
    return AuthUserProfile(
        id="direct-verifier-demo",
        email="verifier@docuproof.local",
        full_name="Demo Verifier",
        role=UserRole.VERIFIER,
        institution_id=None,
        institution_name=None,
        is_active=True,
    )


def create_direct_access_token(role: UserRole) -> tuple[str, int, int]:
    """Issue an HMAC-signed direct-login token and return (token, expires_in, expires_at)."""
    now = int(time.time())
    expires_at = now + DIRECT_TOKEN_TTL_SECONDS
    payload = {"role": role.value, "exp": expires_at}
    encoded_payload = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(
        _get_signing_secret(),
        encoded_payload.encode("ascii"),
        hashlib.sha256,
    ).digest()
    token = f"{DIRECT_TOKEN_PREFIX}{encoded_payload}.{_b64url_encode(sig)}"
    return token, DIRECT_TOKEN_TTL_SECONDS, expires_at


def verify_direct_access_token(token: str) -> Optional[AuthUserProfile]:
    """Verify a direct-login token and return its AuthUserProfile, or None if invalid."""
    if not token.startswith(DIRECT_TOKEN_PREFIX) or not is_direct_login_enabled():
        return None

    body = token[len(DIRECT_TOKEN_PREFIX) :]
    if "." not in body:
        return None
    encoded_payload, encoded_sig = body.split(".", 1)

    expected_sig = hmac.new(
        _get_signing_secret(),
        encoded_payload.encode("ascii"),
        hashlib.sha256,
    ).digest()
    try:
        actual_sig = _b64url_decode(encoded_sig)
    except Exception:
        return None

    if not hmac.compare_digest(expected_sig, actual_sig):
        return None

    try:
        payload = json.loads(_b64url_decode(encoded_payload).decode("utf-8"))
        exp = int(payload.get("exp", 0))
        if exp < int(time.time()):
            return None
        role = UserRole(str(payload.get("role", "")))
    except Exception:
        return None

    return build_direct_profile(role)
