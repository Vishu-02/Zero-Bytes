"""Application configuration loaded from environment variables."""

import os
from pydantic import BaseModel


class Settings(BaseModel):
    """Runtime settings for the DocuProof FastAPI backend."""

    app_name: str = "DocuProof API"
    service_name: str = "docuproof-backend"
    version: str = "0.1.0"
    api_v1_prefix: str = "/api/v1"
    environment: str = os.getenv("ENVIRONMENT", "development")
    debug: bool = os.getenv("DEBUG", "false").lower() in {"1", "true", "yes"}
    cors_origins: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
        ).split(",")
        if origin.strip()
    ]


settings = Settings()
