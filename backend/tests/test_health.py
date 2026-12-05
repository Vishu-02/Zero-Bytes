"""Tests for the DocuProof health endpoint."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint_returns_ok() -> None:
    """GET /api/v1/health returns 200 OK and expected readiness structure."""
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "docuproof-backend"
    assert payload["version"] == "0.2.0"
    assert "checks" in payload
    assert isinstance(payload["checks"]["tesseract_available"], bool)
    assert isinstance(payload["checks"]["signing_key_loaded"], bool)
    assert payload["checks"]["active_key_id"] is None or isinstance(
        payload["checks"]["active_key_id"], str
    )


def test_docs_endpoint_available() -> None:
    """Swagger UI documentation endpoint is reachable."""
    response = client.get("/docs")
    assert response.status_code == 200


def test_cors_allows_local_frontend_origins() -> None:
    """CORS headers allow localhost:3000 and 127.0.0.1:3000."""
    for origin in ("http://localhost:3000", "http://127.0.0.1:3000"):
        response = client.get("/api/v1/health", headers={"Origin": origin})
        assert response.status_code == 200
        assert response.headers.get("access-control-allow-origin") == origin
