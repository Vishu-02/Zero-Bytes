"""FastAPI application entrypoint for DocuProof / ZeroBytes backend."""

from __future__ import annotations

import logging
import os
import uuid

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.auth import router as auth_router
from app.api.certificates import router as certificates_router
from app.api.document_codes import router as document_codes_router
from app.api.document_comparison import router as document_comparison_router
from app.api.document_pdf_forensics import router as document_pdf_forensics_router
from app.api.document_upload import router as document_upload_router
from app.api.document_visual_forensics import router as document_visual_forensics_router
from app.api.forensic_report import router as forensic_report_router
from app.api.v1.qr import router as qr_router
from app.auth.supabase_auth_service import AuthServiceError
from app.crypto.ed25519_service import ensure_signing_keypair, get_active_key_id
from app.schemas.document import ErrorDetail, ErrorResponse
from app.services.file_validator import UploadValidationError

logger = logging.getLogger(__name__)


def _new_request_id() -> str:
    return f"req_{uuid.uuid4().hex[:12]}"


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    app_env = os.getenv("APP_ENV", "development").strip().lower()
    is_prod = app_env == "production"

    app = FastAPI(
        title="DocuProof / ZeroBytes Backend",
        version="0.2.0",
        description="Document upload, SHA-256 integrity registry, and metadata extraction API.",
        docs_url=None if is_prod else "/docs",
        redoc_url=None if is_prod else "/redoc",
        openapi_url=None if is_prod else "/openapi.json",
    )

    cors_raw = os.getenv(
        "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    )
    cors_origins = [origin.strip() for origin in cors_raw.split(",") if origin.strip()]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(AuthServiceError)
    async def handle_auth_service_error(
        _request: Request,
        exc: AuthServiceError,
    ) -> JSONResponse:
        body = ErrorResponse(
            error=ErrorDetail(
                code=exc.code,
                message=exc.message,
                details={},
            ),
            request_id=_new_request_id(),
        )
        return JSONResponse(status_code=exc.status_code, content=body.model_dump())

    @app.exception_handler(UploadValidationError)
    async def handle_upload_validation_error(
        _request: Request,
        exc: UploadValidationError,
    ) -> JSONResponse:
        body = ErrorResponse(
            error=ErrorDetail(
                code=exc.code,
                message=exc.message,
                details=exc.details,
            ),
            request_id=_new_request_id(),
        )
        return JSONResponse(status_code=exc.status_code, content=body.model_dump())

    @app.exception_handler(RequestValidationError)
    async def handle_request_validation_error(
        _request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        body = ErrorResponse(
            error=ErrorDetail(
                code="VALIDATION_ERROR",
                message="Invalid request payload or missing required fields.",
                details={"errors": exc.errors()},
            ),
            request_id=_new_request_id(),
        )
        return JSONResponse(status_code=400, content=body.model_dump())

    @app.exception_handler(Exception)
    async def handle_unexpected_error(
        _request: Request,
        exc: Exception,
    ) -> JSONResponse:
        request_id = _new_request_id()
        logger.exception("Unhandled server error request_id=%s: %s", request_id, exc)
        body = ErrorResponse(
            error=ErrorDetail(
                code="INTERNAL_ERROR",
                message="An unexpected server error occurred.",
            ),
            request_id=request_id,
        )
        return JSONResponse(status_code=500, content=body.model_dump())

    @app.get("/api/v1/health", tags=["health"])
    async def health_check() -> dict[str, object]:
        import pytesseract

        tesseract_ok = False
        tesseract_ver = "unavailable"
        try:
            tesseract_ver = str(pytesseract.get_tesseract_version())
            tesseract_ok = True
        except Exception:
            tesseract_ok = False

        key_loaded = False
        active_key_id = get_active_key_id()
        try:
            _, active_key_id = ensure_signing_keypair()
            key_loaded = True
        except Exception:
            key_loaded = False

        return {
            "status": "ok",
            "service": "docuproof-backend",
            "version": "0.2.0",
            "checks": {
                "tesseract_available": tesseract_ok,
                "tesseract_version": tesseract_ver,
                "signing_key_loaded": key_loaded,
                "active_key_id": active_key_id,
            },
        }

    app.include_router(auth_router)
    app.include_router(certificates_router)
    app.include_router(qr_router, prefix="/api/v1")
    app.include_router(document_upload_router)
    app.include_router(document_comparison_router)
    app.include_router(document_codes_router)
    app.include_router(document_visual_forensics_router)
    app.include_router(document_pdf_forensics_router)
    app.include_router(forensic_report_router)
    return app


app = create_app()
