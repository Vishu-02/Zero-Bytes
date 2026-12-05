"""Comprehensive backend tests for authentication and Role-Based Access Control (RBAC)."""

from __future__ import annotations

from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient

from app.auth.supabase_auth_service import (
    AuthenticatedIdentity,
    AuthServiceError,
    get_auth_service,
)
from app.db import Issuer, UserProfile, reset_engine, session_scope
from app.main import create_app


class FakeSupabaseAuthService:
    """In-memory deterministic auth provider simulating Supabase Auth for RBAC tests."""

    def __init__(self) -> None:
        self.users: dict[str, tuple[str, str]] = {
            "issuer@uni.edu": ("uid-issuer-1", "IssuerPass123!"),
            "verifier@audit.org": ("uid-verifier-1", "VerifierPass123!"),
        }
        self.tokens: dict[str, AuthenticatedIdentity] = {}
        self.expired_tokens: set[str] = {"expired-jwt-token"}

    def sign_in_with_password(self, email: str, password: str) -> AuthenticatedIdentity:
        entry = self.users.get(email.lower())
        if entry is None or entry[1] != password:
            raise AuthServiceError(
                "Invalid email or password.",
                status_code=401,
                code="INVALID_CREDENTIALS",
            )
        uid, _ = entry
        token = f"tok-{uid}"
        identity = AuthenticatedIdentity(
            user_id=uid,
            email=email.lower(),
            access_token=token,
            refresh_token=f"ref-{uid}",
            expires_in=3600,
            expires_at=9999999999,
        )
        self.tokens[token] = identity
        return identity

    def validate_access_token(self, access_token: str) -> AuthenticatedIdentity:
        if access_token in self.expired_tokens:
            raise AuthServiceError(
                "Invalid or expired authentication token.",
                status_code=401,
                code="INVALID_OR_EXPIRED_TOKEN",
            )
        identity = self.tokens.get(access_token)
        if identity is None:
            raise AuthServiceError(
                "Invalid or expired authentication token.",
                status_code=401,
                code="INVALID_OR_EXPIRED_TOKEN",
            )
        return identity

    def sign_out(self, access_token: str) -> None:
        self.tokens.pop(access_token, None)

    def send_password_reset(self, email: str) -> None:
        return None

    def create_user(
        self, *, email: str, password: str, full_name: str, email_confirm: bool = True
    ) -> AuthenticatedIdentity:
        uid = f"uid-{len(self.users) + 1}"
        self.users[email.lower()] = (uid, password)
        return AuthenticatedIdentity(user_id=uid, email=email.lower())


@pytest.fixture()
def auth_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "auth_rbac.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setenv("UPLOAD_STORAGE_DIR", str(tmp_path / "uploads"))
    monkeypatch.setenv("ED25519_PRIVATE_KEY_PATH", str(tmp_path / "keys" / "priv.pem"))
    monkeypatch.setenv("ED25519_PUBLIC_KEYS_DIR", str(tmp_path / "keys" / "public"))
    reset_engine()

    backend_dir = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    command.upgrade(alembic_cfg, "head")

    with session_scope() as db:
        db.add(Issuer(issuer_id="demo-university", name="Zero-Bytes Institute of Technology"))
        db.flush()
        db.add(
            UserProfile(
                id="uid-issuer-1",
                email="issuer@uni.edu",
                full_name="Dr. Meera Iyer",
                role="issuer",
                institution_id="demo-university",
                is_active=True,
            )
        )
        db.add(
            UserProfile(
                id="uid-verifier-1",
                email="verifier@audit.org",
                full_name="Rohan Nair",
                role="verifier",
                institution_id=None,
                is_active=True,
            )
        )

    fake_auth = FakeSupabaseAuthService()
    app = create_app()
    app.dependency_overrides[get_auth_service] = lambda: fake_auth
    return TestClient(app)


def _login(client: TestClient, email: str, password: str, requested_role: str | None = None) -> dict:
    body: dict[str, object] = {"email": email, "password": password}
    if requested_role is not None:
        body["requested_role"] = requested_role
    resp = client.post("/api/v1/auth/login", json=body)
    assert resp.status_code == 200, resp.text
    return resp.json()


def test_issuer_and_verifier_login_and_role_mismatch(auth_client: TestClient) -> None:
    # 1. Issuer login
    issuer_session = _login(auth_client, "issuer@uni.edu", "IssuerPass123!", "issuer")
    assert issuer_session["user"]["role"] == "issuer"
    assert issuer_session["user"]["institution_id"] == "demo-university"

    # 2. Verifier login
    verifier_session = _login(auth_client, "verifier@audit.org", "VerifierPass123!", "verifier")
    assert verifier_session["user"]["role"] == "verifier"

    # Attempting to log into mismatched role mode is rejected (server role wins)
    mismatch = auth_client.post(
        "/api/v1/auth/login",
        json={"email": "verifier@audit.org", "password": "VerifierPass123!", "requested_role": "issuer"},
    )
    assert mismatch.status_code == 403


def test_incorrect_password_and_invalid_user(auth_client: TestClient) -> None:
    # 3. Incorrect password
    bad_pw = auth_client.post(
        "/api/v1/auth/login",
        json={"email": "issuer@uni.edu", "password": "WrongPassword!"},
    )
    assert bad_pw.status_code == 401

    # 4. Invalid user
    bad_user = auth_client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@unknown.org", "password": "SomePassword123!"},
    )
    assert bad_user.status_code == 401


def test_expired_session_and_unauthenticated_access(auth_client: TestClient) -> None:
    # 5. Expired session
    expired = auth_client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer expired-jwt-token"},
    )
    assert expired.status_code == 401

    # 8. Unauthenticated access to protected endpoints
    assert auth_client.get("/api/v1/auth/me").status_code == 401
    assert auth_client.get("/api/v1/documents/issued").status_code == 401
    assert auth_client.get("/api/v1/documents/history").status_code == 401
    assert auth_client.post("/api/v1/documents/issue", json={}).status_code == 401
    assert (
        auth_client.post(
            "/api/v1/documents/verify",
            files={"file": ("test.pdf", b"%PDF-1.4\n", "application/pdf")},
        ).status_code
        == 401
    )


def test_rbac_cross_role_enforcement_and_logout(auth_client: TestClient) -> None:
    issuer_tok = _login(auth_client, "issuer@uni.edu", "IssuerPass123!")["access_token"]
    verifier_tok = _login(auth_client, "verifier@audit.org", "VerifierPass123!")["access_token"]

    # 6. Issuer attempting verifier-restricted functionality -> 403
    issuer_verify = auth_client.post(
        "/api/v1/documents/verify",
        headers={"Authorization": f"Bearer {issuer_tok}"},
        files={"file": ("test.pdf", b"%PDF-1.4\n", "application/pdf")},
    )
    assert issuer_verify.status_code == 403

    # 7. Verifier attempting to issue a certificate -> 403
    verifier_issue = auth_client.post(
        "/api/v1/documents/issue",
        headers={"Authorization": f"Bearer {verifier_tok}"},
        json={
            "recipient_name": "Priya Nair",
            "student_id": "STU-2026-1042",
            "institution_name": "Zero-Bytes Institute of Technology",
            "program_name": "B.Tech Computer Science",
            "degree_or_credential": "Bachelor of Technology",
            "grade_or_score": "9.14 CGPA",
            "issue_date": "2026-05-15",
        },
    )
    assert verifier_issue.status_code == 403
    assert (
        auth_client.get(
            "/api/v1/documents/issued",
            headers={"Authorization": f"Bearer {verifier_tok}"},
        ).status_code
        == 403
    )

    # Public signup cannot self-assign issuer role
    self_issuer = auth_client.post(
        "/api/v1/auth/register",
        json={
            "email": "attacker@evil.org",
            "password": "StrongPassword123!",
            "full_name": "Attacker",
            "role": "issuer",
        },
    )
    assert self_issuer.status_code == 403

    # 9. Logout and session termination
    logout_resp = auth_client.post(
        "/api/v1/auth/logout",
        headers={"Authorization": f"Bearer {issuer_tok}"},
    )
    assert logout_resp.status_code == 200
    after_logout = auth_client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {issuer_tok}"},
    )
    assert after_logout.status_code == 401


def test_direct_login_for_both_roles(
    auth_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    for role in ("issuer", "verifier"):
        resp = auth_client.post("/api/v1/auth/direct-login", json={"role": role})
        assert resp.status_code == 200
        body = resp.json()
        assert body["user"]["role"] == role
        tok = body["access_token"]

        me = auth_client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {tok}"},
        )
        assert me.status_code == 200
        assert me.json()["role"] == role

    monkeypatch.setenv("ENABLE_DIRECT_LOGIN", "false")
    disabled_resp = auth_client.post("/api/v1/auth/direct-login", json={"role": "issuer"})
    assert disabled_resp.status_code == 403
