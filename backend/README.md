# DocuProof Backend (FastAPI)

Backend service for DocuProof — Digital Document Authenticity Verification Platform.

## Prerequisites

- Python `>= 3.11`
- System Tesseract OCR `>= 5.0` (optional; reported by `/api/v1/health`, required when image OCR is integrated)

## Setup & Virtual Environment

From `backend/`:

```bash
python3 -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install --upgrade pip
pip install -r requirements.txt
```

## Environment Variables

Copy the root `.env.example` to `.env` if you need custom settings (never commit `.env` or real private keys):

```bash
cp ../.env.example ../.env
```

Runtime variables read by `app/core/config.py`:

| Variable | Default | Description |
|---|---|---|
| `ENVIRONMENT` | `development` | Runtime environment label |
| `DEBUG` | `false` | Enable debug mode (`1`, `true`, `yes`) |
| `CORS_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | Comma-separated allowed frontend origins |

Development Ed25519 keys are stored locally in `backend/keys/` (gitignored) and auto-created on first issuance if absent.

## Running the Backend

From `backend/` with `venv` activated:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- Health Check: `http://localhost:8000/api/v1/health`

## API Endpoints (`/api/v1`)

- `GET /api/v1/health` — Service readiness, Tesseract availability, and status.
- `POST /api/v1/documents/issue` — Validates certificate fields with Pydantic, signs the canonical JSON payload with Ed25519, generates a QR code, and returns a downloadable ReportLab PDF (`pdf_base64`).
- `POST /api/v1/documents/verify` — Accepts `.pdf`, `.png`, `.jpg`, or `.jpeg` (max 10 MB), decodes the QR envelope, verifies the Ed25519 signature against trusted public keys, extracts visible PDF text (via PyMuPDF) to compare against the signed payload, and returns a structured forensic report.
- `POST /api/v1/qr/generate` — Generates a signed QR code PNG + JSON envelope.
- `POST /api/v1/qr/decode` — Decodes and verifies a QR code image.

## Testing

From `backend/` with `venv` activated:

```bash
pytest -v
```

## Hackathon Demo Procedure (Synthetic Data)

1. **Start Backend & Frontend**:
   - Backend: `cd backend && ./venv/bin/uvicorn app.main:app --reload --port 8000`
   - Frontend: `cd frontend && npm run dev`
   - Open `http://localhost:3000` and confirm the **Backend connection** card shows `Online`.
2. **Issue a Fictional Student Certificate (`/issue`)**:
   - Click **Fill sample** (uses synthetic data: `Aarav Sharma`, `STU-2026-1042`, `Zero-Bytes Institute of Technology`, `9.14 CGPA`, `2026-05-15`) and submit **Issue certificate**.
   - Download the generated PDF (`CERT-....pdf`).
3. **Verify the Original Certificate (`/verify`)**:
   - Upload the downloaded PDF.
   - Confirm `overall_status` is **Verified authentic**, `signature_check` is **Valid** (Ed25519 cryptographic proof), and **Visible content comparison** shows `6/6 match`.
4. **Test a Changed Visible Field (Visual vs. Cryptographic Distinction)**:
   - Upload a PDF where the visible grade or student name was edited without re-signing the QR.
   - Confirm **Signature validity** remains **Valid** (the QR payload is authentic) while **Overall verdict** becomes **Discrepancy detected** and the tampered field is flagged in **Discrepancies** and **Visible content comparison**.
5. **Test an Invalid Signature / Tampered QR**:
   - Upload a QR image with a modified signature or unknown `key_id`.
   - Confirm **Overall verdict** is **Signature invalid** and no signed payload is trusted.

## Known Limitations

- **Image OCR & Visual Anomaly Detection**: Full Tesseract OCR and pixel-level visual forensics for scanned images (`.png`/`.jpg` without a PDF text layer) are not yet integrated; `forensic_report.ocr_status` reports `NOT_RUN` for those cases.
- **PDF Text Comparison Scope**: Visible-content comparison currently inspects PDF text layers via PyMuPDF (`page.get_text("text")`).
- **Health Key Status**: `/api/v1/health` currently reports static `signing_key_loaded: false` and `active_key_id: null`.
- **Session-Only History**: Verification results are stored in browser `sessionStorage` rather than a persistent backend database.
