"""Health check endpoint for DocuProof backend."""

import shutil
import subprocess
from fastapi import APIRouter
from pydantic import BaseModel

from app.core.config import settings

router = APIRouter(tags=["Health"])


class HealthChecks(BaseModel):
    """Readiness details for external binaries and cryptographic keys."""

    tesseract_available: bool
    tesseract_version: str | None = None
    signing_key_loaded: bool
    active_key_id: str | None = None


class HealthResponse(BaseModel):
    """Response schema for GET /api/v1/health."""

    status: str
    service: str
    version: str
    checks: HealthChecks


def _detect_tesseract() -> tuple[bool, str | None]:
    """Check whether the system tesseract binary is available."""
    if shutil.which("tesseract") is None:
        return False, None
    try:
        result = subprocess.run(
            ["tesseract", "--version"],
            capture_output=True,
            text=True,
            timeout=2,
            check=False,
        )
        first_line = (result.stdout or result.stderr or "").splitlines()[0]
        version = first_line.replace("tesseract", "").strip() or None
        return result.returncode == 0, version
    except (OSError, IndexError, subprocess.SubprocessError):
        return False, None


@router.get("/health", response_model=HealthResponse, summary="Service health check")
async def get_health() -> HealthResponse:
    """Return service status and readiness checks."""
    tesseract_available, tesseract_version = _detect_tesseract()
    return HealthResponse(
        status="ok",
        service=settings.service_name,
        version=settings.version,
        checks=HealthChecks(
            tesseract_available=tesseract_available,
            tesseract_version=tesseract_version,
            signing_key_loaded=False,
            active_key_id=None,
        ),
    )
