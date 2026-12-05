# DocuProof Backend (FastAPI)

Backend service for DocuProof — Digital Document Authenticity Verification Platform.

## Prerequisites

- Python `>= 3.11`
- System Tesseract OCR `>= 5.0` (optional for Milestone 1 health check; required for OCR in later milestones)

## Setup & Virtual Environment

From `backend/`:

```bash
python3 -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install --upgrade pip
pip install -r requirements.txt
```

For Milestone 1 (Backend Foundation) only, the minimal dependencies are:

```bash
pip install fastapi==0.165.1 "uvicorn[standard]==0.55.0" pydantic==2.14.4 pytest==9.2.0 httpx==0.29.0
```

## Environment Variables

Copy the root `.env.example` to `.env` if you need custom settings:

```bash
cp ../.env.example ../.env
```

## Running the Backend

From `backend/` with `venv` activated:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- Health Check: `http://localhost:8000/api/v1/health`

## Testing

From `backend/` with `venv` activated:

```bash
pytest -v
```
