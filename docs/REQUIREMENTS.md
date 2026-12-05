# DocuProof — System Requirements

**Project Name:** DocuProof  
**Team:** Zero-Bytes  
**Status:** Milestone 0 — Baseline Specification

---

## 1. Functional Requirements

### Issuance & Cryptography (Vishwas)
- **FR-01 — Structured Certificate Input:** The system shall accept structured educational certificate fields (`certificate_id`, `recipient_name`, `student_id`, `institution_name`, `program_name`, `degree_or_credential`, `grade_or_score`, `issue_date`, and optional `expiry_date` or `metadata`).
- **FR-02 — Canonical JSON Serialization:** Before signing, the backend shall serialize the certificate payload into deterministic canonical JSON (UTF-8 encoding, lexicographically sorted keys, no extraneous whitespace).
- **FR-03 — Ed25519 Digital Signature:** The backend shall sign the canonical JSON payload using the issuer's Ed25519 private key and attach `key_id`, `algorithm` (`Ed25519`), and base64url-encoded `signature` metadata.
- **FR-04 — QR-Code Generation:** The backend shall encode the signed verification payload (or signed envelope) into a scannable QR code image.
- **FR-05 — Certificate PDF Generation:** The backend shall generate an A4/Letter PDF certificate rendering the visible human-readable certificate fields alongside the embedded QR code.

### Verification, OCR & Forensics (Vishwas & Yakub)
- **FR-06 — Document Upload & Validation:** The system shall allow users to upload a certificate file (`.pdf`, `.png`, `.jpg`, `.jpeg`) up to a configured maximum size (default `10 MB`) and reject unsupported MIME types, magic-byte mismatches, or oversized files.
- **FR-07 — QR Decoding:** The backend shall render/extract image regions from the uploaded document and decode the embedded QR code payload using OpenCV.
- **FR-08 — Public-Key Signature Verification:** The backend shall look up the trusted Ed25519 public key corresponding to `key_id` and cryptographically verify the QR payload signature before trusting any payload fields.
- **FR-09 — Visible Content Extraction:** The backend shall extract visible text and bounding-box coordinates from the uploaded document using PyMuPDF (for selectable PDF text, where present) and Tesseract OCR (`pytesseract`) on rendered page images (always performed to catch flattened or rasterized edits).
- **FR-10 — Signed Payload vs. Visible Content Comparison:** The backend shall normalize and compare each signed payload field (e.g., recipient name, credential, grade, issue date, certificate ID) against the extracted visible text.
- **FR-11 — Discrepancy & Visual Anomaly Detection:** The backend shall flag missing fields, altered values, low-confidence/tampered text regions, and missing/unreadable QR codes, clearly distinguishing cryptographic failure from OCR discrepancy or visual anomalies.
- **FR-12 — Suspicious-Region Highlighting:** When discrepancies or anomalies are detected, the backend shall record page coordinates/bounding boxes and produce an annotated preview image highlighting suspicious regions.
- **FR-13 — Forensic Summary Report:** The backend shall generate a structured, human-readable forensic summary explaining the cryptographic check, field-by-field comparison results, and visual/OCR findings for reviewer inspection.

### Frontend, Integration & Health (Vivek)
- **FR-14 — Certificate Issuance UI:** The frontend shall provide a validated form for issuing certificates, previewing signed metadata, and downloading the generated PDF.
- **FR-15 — Verification Dashboard UI:** The frontend shall provide an upload workflow and a result dashboard displaying overall status, cryptographic verification details, field-by-field comparison table, highlighted document preview, and forensic report.
- **FR-16 — Health Endpoint:** The backend shall expose `GET /api/v1/health` returning service status, version, and OCR/key readiness checks.

---

## 2. Non-Functional Requirements

| Category | Requirement |
|---|---|
| **Security** | Ed25519 private keys remain strictly on the backend and are never exposed in frontend code, API responses, or QR payloads. Uploaded files are validated by extension, MIME type, and magic bytes, stored only in ephemeral temp directories using generated UUID filenames (no path traversal), and never executed. No real PII or private keys may be committed to Git. |
| **Performance** | Certificate issuance (`POST /api/v1/documents/issue`) should complete within **2 seconds** under normal local conditions. Document verification including rendering and OCR (`POST /api/v1/documents/verify`) should complete within **8 seconds** for a standard 1-page certificate. |
| **Reliability** | All API errors must return structured JSON error responses (`error.code`, `error.message`, `request_id`). Temporary upload artifacts must be cleaned up in `finally` blocks even when OCR or decoding fails. |
| **Maintainability** | Strict module separation across `frontend/`, `backend/app/issuance/`, `backend/app/crypto/`, `backend/app/ocr/`, `backend/app/forensics/`, and `backend/app/reports/` with shared TypeScript/Zod and Pydantic contract alignment. |
| **Usability** | Verification outcomes must clearly distinguish **Verified / Authentic**, **Review Required (OCR/Visual Discrepancy)**, and **Invalid / Failed Signature**, using plain language and visual highlights. |
| **Compatibility** | Runs locally on macOS (Apple Silicon / Intel), Linux, and Windows via standard Node.js (`20+`) and Python (`3.11+`) toolchains without proprietary GPU drivers. |

---

## 3. Technical Requirements

### 3.1 Software Prerequisites (OS-Level)

| Tool | Minimum Version | Verified Environment | Purpose |
|---|---|---|---|
| **Node.js** | `>= 20.x` LTS | `v24.11.1` | Next.js frontend runtime |
| **npm** | `>= 10.x` | `11.6.2` | Frontend package management |
| **Python** | `>= 3.11` | `3.14.6` | FastAPI backend & forensic pipeline |
| **Tesseract OCR** | `>= 5.0` | `5.5.1` (`leptonica-1.86.0`) | Primary OCR engine (OS-level binary) |
| **Git** | `>= 2.30` | System Git | Version control |

#### Installing Tesseract OCR (OS Dependency)

- **macOS (Homebrew):**
  ```bash
  brew install tesseract
  ```
- **Ubuntu / Debian:**
  ```bash
  sudo apt-get update && sudo apt-get install -y tesseract-ocr libgl1
  ```
- **Windows:**
  Install the official UB Mannheim Tesseract Windows installer (`5.x`) and add the installation directory (e.g., `C:\Program Files\Tesseract-OCR`) to `PATH`.

### 3.2 Selected Backend Python Dependencies (`backend/requirements.txt`)

All versions below are verified compatible with Python `>= 3.11` (including `3.14` via `cp314`/`abi3` wheels):

| Package | Version | Purpose |
|---|---|---|
| `fastapi` | `0.165.1` | REST API framework |
| `uvicorn[standard]` | `0.55.0` | ASGI server |
| `pydantic` | `2.14.4` | Request/response schema validation |
| `python-multipart` | `0.0.34` | Multipart file upload parsing (`UploadFile`) |
| `cryptography` | `51.0.1` | Ed25519 key generation, signing, verification |
| `qrcode` | `8.2` | QR code generation |
| `opencv-python` | `5.1.0.95` | QR code decoding (`QRCodeDetector`) & image processing |
| `PyMuPDF` | `2.2` | PDF certificate generation, text extraction & page rasterization |
| `pillow` | `13.0.0` | Image manipulation, cropping, bounding-box annotation |
| `pytesseract` | `0.3.13` | Python wrapper for Tesseract OCR |
| `pytest` | `9.2.0` | Backend & security test runner |
| `httpx` | `0.29.0` | FastAPI `TestClient` / async HTTP testing |

> **Design Note:** SQLite (`sqlite3`) is included in the Python standard library and requires no extra dependency. PyMuPDF handles both PDF creation and PDF parsing so no duplicate PDF library (such as `reportlab` or `pdf2image`) is needed.

### 3.3 Selected Frontend Dependencies (to be initialized in `frontend/`)

| Package | Selected Version | Purpose |
|---|---|---|
| `next` | `16.5.0` | React full-stack / App Router framework |
| `react` / `react-dom` | `19.3.1` | UI rendering library |
| `typescript` | `7.0.2` | Type safety |
| `tailwindcss` | `4.3.5` | Utility-first CSS styling |
| `lucide-react` | `1.87.0` | UI icons |
| `react-hook-form` | `7.92.0` | Certificate issuance & upload forms |
| `zod` | `4.6.7` | Client-side schema validation |
| `@hookform/resolvers` | `7.0.12` | Zod integration for React Hook Form |
| `axios` | `1.22.0` | Typed HTTP client for FastAPI integration (or native `fetch`) |
| `shadcn/ui` | CLI (`npx shadcn@latest init`) | Accessible UI component primitives |

### 3.4 Initialization Commands (When Ready to Start Implementation)

**Backend Setup:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install --upgrade pip
pip install -r requirements.txt
```

**Frontend Initialization (run once during Milestone 1):**
```bash
npx create-next-app@16.5.0 frontend --typescript --tailwind --eslint --app --src-dir=false --import-alias="@/*"
cd frontend
npm install lucide-react react-hook-form zod @hookform/resolvers axios
npx shadcn@latest init
```

---

## 4. Acceptance Criteria (MVP)

| Feature ID | Acceptance Condition |
|---|---|
| **AC-01 (Issuance)** | Submitting valid synthetic certificate data via the UI calls `POST /api/v1/documents/issue` and returns a downloadable PDF containing human-readable fields and a scannable QR code. |
| **AC-02 (Signature Integrity)** | Modifying even 1 byte of the canonical JSON payload or signature string causes `POST /api/v1/documents/verify` to report `signature_valid: false` with a cryptographic failure explanation. |
| **AC-03 (Scenario A — Authentic)** | Uploading an unmodified issued PDF produces `overall_status: "verified"`, `signature_valid: true`, zero field discrepancies, and a green verified badge in the UI. |
| **AC-04 (Scenario B — Tampered Visible Text)** | Editing the student name, grade, or issue date in the PDF without altering the QR code causes `signature_valid: true` (payload authentic) **AND** detects the field mismatch (`overall_status: "discrepancy_detected"`), returning bounding-box coordinates, an annotated image highlighting the tampered field, and a forensic report explaining the discrepancy. |
| **AC-05 (Missing/Corrupted QR)** | Uploading a document with no QR code or an unreadable QR code returns a structured `qr_missing` / `qr_unreadable` status without crashing the server. |
| **AC-06 (Upload Security)** | Uploading `.exe`, `.html`, `.svg`, oversized files (`> 10 MB`), or filenames containing `../` is rejected cleanly with HTTP `400` or `413` and leaves no persistent uploaded file on disk. |
| **AC-07 (Health Check)** | `GET /api/v1/health` returns HTTP `200` with service status, Tesseract availability, and loaded public key IDs. |
