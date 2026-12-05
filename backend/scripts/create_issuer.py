"""CLI script to provision an authorised ISSUER account in Supabase Auth and user_profiles.

Public registration strictly restricts users to the VERIFIER role.
Run this script as an administrator to create the first authorised ISSUER account:

    cd backend
    .venv/bin/python scripts/create_issuer.py \
        --email admin@institution.edu \
        --password "<STRONG_PASSWORD>" \
        --full-name "Institution Admin" \
        --institution-id demo-university \
        --institution-name "Zero-Bytes Institute of Technology"
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.auth.supabase_auth_service import SupabaseAuthService
from app.db import Issuer, UserProfile, session_scope
from app.schemas.auth import UserRole


def main() -> int:
    parser = argparse.ArgumentParser(description="Create an authorised DocuProof ISSUER account.")
    parser.add_argument("--email", required=True)
    parser.add_argument("--password", required=True)
    parser.add_argument("--full-name", required=True)
    parser.add_argument("--institution-id", default="demo-university")
    parser.add_argument("--institution-name", default="Zero-Bytes Institute of Technology")
    args = parser.parse_args()

    auth_service = SupabaseAuthService()
    identity = auth_service.create_user(
        email=args.email.strip().lower(),
        password=args.password,
        full_name=args.full_name.strip(),
        email_confirm=True,
    )

    with session_scope() as db:
        issuer = db.get(Issuer, args.institution_id)
        if issuer is None:
            issuer = Issuer(
                issuer_id=args.institution_id,
                name=args.institution_name,
            )
            db.add(issuer)
            db.flush()

        profile = db.get(UserProfile, identity.user_id)
        if profile is None:
            profile = UserProfile(
                id=identity.user_id,
                email=identity.email,
                full_name=args.full_name.strip(),
                role=UserRole.ISSUER.value,
                institution_id=args.institution_id,
                is_active=True,
            )
            db.add(profile)
        else:
            profile.role = UserRole.ISSUER.value
            profile.institution_id = args.institution_id
            profile.full_name = args.full_name.strip()
            profile.is_active = True

    print(
        f"Provisioned ISSUER account: id={identity.user_id}, email={identity.email}, "
        f"institution_id={args.institution_id}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
