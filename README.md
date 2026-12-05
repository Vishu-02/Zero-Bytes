# Zero-Bytes — DocuProof

**Digital Identity & Document Authenticity Checker (PS 04)**

DocuProof is a document authenticity platform built by team **Zero-Bytes** that enables educational institutions to issue **Ed25519-signed PDF certificates** with embedded QR codes and enables anyone to verify both **cryptographic validity** and **visible document content** using PDF parsing, Tesseract OCR, and forensic discrepancy highlighting.

---

## Team

| Member | Role | Primary Ownership |
|---|---|---|
| **Vivek** | Team Lead, Frontend & Integration | Architecture coordination, Next.js frontend & dashboard, API integration, E2E testing, demo prep |
| **Vishwas** | Backend & Cryptography | FastAPI backend, canonical JSON, Ed25519 signing/verification, QR generation/decoding, PDF generation, security testing |
| **Yakub** | OCR & Forensic Detection | Tesseract OCR & PyMuPDF extraction, payload-vs-visible-text comparison, discrepancy detection, region highlighting, forensic reports |

---

## Problem Statement

Digital educational certificates (PDFs and scanned images) are easy to alter using common PDF or image editors—changing a recipient's name, grade, or issue date without leaving obvious visual clues. Relying solely on visual checks or manual registrar verification is slow and error-prone. Even when a QR code is embedded, a valid QR signature only proves the signed payload inside the QR code—not that the visible text printed on the PDF matches that payload.

## Solution Overview

DocuProof closes that gap by combining two verification layers:

1. **Cryptographic Issuance & QR Binding:** Certificate metadata is serialized into deterministic canonical JSON, signed with an issuer **Ed25519** private key, and embedded as a QR code inside the generated PDF certificate.
2. **OCR & Forensic Cross-Verification:** When a certificate is uploaded for verification, the backend verifies the Ed25519 signature via `key_id`, extracts visible text with PyMuPDF + Tesseract OCR, compares visible text field-by-field against the signed payload, highlights suspicious regions, and generates an explainable forensic summary report.

---

## Key Features

### MVP Scope
- Structured certificate issuance form and downloadable QR-embedded PDF generation
- Deterministic canonical JSON serialization + Ed25519 digital signatures with `key_id`
- Secure file upload (`.pdf`, `.png`, `.jpg`, `.jpeg`) with magic-byte and size validation
- OpenCV QR decoding + Ed25519 public-key verification
- PyMuPDF + Tesseract OCR visible text extraction and bounding-box mapping
- Field-level comparison between signed payload and extracted visible text
- Annotated document preview highlighting suspicious/mismatched regions
- Verification dashboard with clear status badges and human-readable forensic summary

---

## How the System Works

### Issuance Flow
1. Institution admin enters structured certificate data in the Next.js UI.
2. FastAPI builds canonical JSON (`UTF-8`, sorted keys) and signs it with the backend Ed25519 private key.
3. Backend generates a QR code containing the signed envelope and renders a printable PDF certificate.

### Verification Flow
1. User uploads a certificate PDF or image for verification.
2. Backend validates file type, magic bytes, and size, renders the page, and decodes the QR code.
3. Ed25519 signature is verified against the trusted issuer public key **before** trusting payload values.
4. PyMuPDF + Tesseract OCR extract visible text and coordinates, then compare visible fields against the signed payload.
5. Discrepancies or visual anomalies are highlighted with bounding boxes and explained in the forensic report.

---

## Architecture Diagram

```mermaid
flowchart LR
    User["User / Institution Admin"] --> FE["Next.js Frontend (Vivek)"]
    FE -->|"REST JSON / Multipart Upload"| API["FastAPI Modular Monolith (Vishwas)"]

    subgraph Backend["Backend Services"]
        API --> Issuance["Issuance & PDF Engine (Vishwas)"]
        API --> Crypto["Ed25519 & Canonical JSON (Vishwas)"]
        API --> Verifier["Verification Pipeline (Yakub)"]
        Verifier --> Crypto
        Verifier --> OCR["PyMuPDF + Tesseract OCR (Yakub)"]
        OCR --> Forensics["Comparison & Region Highlighting (Yakub)"]
        Forensics --> Reports["Forensic Report Builder (Yakub)"]
        Crypto --> DB[("SQLite Key / Issuance Store")]
    end
```

See [Architecture](docs/ARCHITECTURE.md) for detailed sequence diagrams and module boundaries.

---

## Technology Stack

| Area | Selected Stack |
|---|---|
| **Frontend** | Next.js `16.5.0`, React `19.3.1`, TypeScript `7.0.2`, Tailwind CSS `4.3.5`, shadcn/ui, Lucide React `1.87.0`, React Hook Form `7.92.0`, Zod `4.6.7`, Axios `1.22.0` |
| **Backend** | Python `>= 3.11`, FastAPI `0.165.1`, Uvicorn `0.55.0`, Pydantic `2.14.4`, `python-multipart` `0.0.34`, SQLite |
| **Cryptography & PDF** | `cryptography` `51.0.1` (Ed25519), `qrcode` `8.2`, `opencv-python` `5.1.0.95`, `PyMuPDF` `2.2`, `pillow` `13.0.0` |
| **OCR & Forensics** | Tesseract OCR `5.x` (`pytesseract` `0.3.13`), OpenCV, PyMuPDF, Pillow |
| **Testing** | `pytest` `9.2.0`, `httpx` `0.29.0` |

---

## Repository Structure

### Current Foundation (Milestone 0)
```text
Zero-Bytes/
├── backend/
│   └── requirements.txt       # Pinned Python dependencies
├── docs/
│   ├── PROJECT.md             # Project brief & MVP scope
│   ├── REQUIREMENTS.md        # Functional, non-functional & technical specs
│   ├── ARCHITECTURE.md        # Modular monolith architecture & security design
│   └── API_CONTRACT.md        # Proposed REST API & schema contracts
├── .env.example               # Sample non-secret environment variables
├── .gitignore                 # Ignore rules for Node, Python, keys & temp files
└── README.md
```

### Planned Application Layout (Milestones 1–4)
- `frontend/` — Next.js App Router dashboard (`app/`, `components/`, `lib/`, `package.json`) — **Vivek**
- `backend/app/` — Modular monolith (`main.py`, `api/`, `issuance/`, `crypto/` — **Vishwas**; `verification/`, `ocr/`, `forensics/`, `reports/` — **Yakub**)
- `shared/` — Shared JSON schemas and API contracts
- `samples/` — Synthetic non-PII test certificates for Scenarios A & B

---

## Installation Instructions

### 1. Prerequisites
- **Node.js** `>= 20.x` and **npm** `>= 10.x`
- **Python** `>= 3.11`
- **Tesseract OCR** `>= 5.0` (OS-level binary):
  ```bash
  # macOS
  brew install tesseract

  # Ubuntu / Debian
  sudo apt-get update && sudo apt-get install -y tesseract-ocr libgl1
  ```

### 2. Backend Setup
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install --upgrade pip
pip install -r requirements.txt
```

### 3. Frontend Setup (when `frontend/` is initialized in Milestone 1)
```bash
npx create-next-app@16.5.0 frontend --typescript --tailwind --eslint --app --src-dir=false --import-alias="@/*"
cd frontend
npm install lucide-react react-hook-form zod @hookform/resolvers axios
npx shadcn@latest init
```

---

## Environment Configuration

Copy `.env.example` to `.env` (never commit `.env` or private keys):

```bash
cp .env.example .env
```

Refer to [.env.example](.env.example) for backend port, CORS origin, upload limits, key paths, and `NEXT_PUBLIC_API_BASE_URL`.

---

## Running Frontend and Backend (Planned Commands)

Once application modules are implemented in Milestone 1+:

```bash
# Terminal 1 — Backend (from backend/ with .venv active)
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Terminal 2 — Frontend (from frontend/)
npm run dev
```

---

## API Documentation

Proposed REST endpoints (see [API and Data Contracts](docs/API_CONTRACT.md) for full request/response schemas and error formats):

| Method | Endpoint | Purpose | Status |
|---|---|---|---|
| `GET` | `/api/v1/health` | Service, Tesseract, and key readiness check | Proposed |
| `POST` | `/api/v1/documents/issue` | Sign canonical payload and generate QR-embedded PDF | Proposed |
| `POST` | `/api/v1/documents/verify` | Verify QR Ed25519 signature and run OCR/forensic check | Proposed |

---

## Documentation Index

- [Project Brief](docs/PROJECT.md)
- [Requirements & Acceptance Criteria](docs/REQUIREMENTS.md)
- [System Architecture & Security](docs/ARCHITECTURE.md)
- [API & Data Contracts (Proposed)](docs/API_CONTRACT.md)

---

## Security Considerations

- **Private Key Isolation:** Ed25519 private keys remain strictly on the backend and are never exposed in frontend bundles, API responses, or QR payloads.
- **Canonical Signing & Trust Order:** Canonical JSON is signed with Ed25519 (`key_id` included); signature verification always runs before trusting any QR payload data.
- **Safe File Handling:** Uploads are validated by extension, MIME type, magic bytes, and size limit (`10 MB`), stored ephemerally under UUID temp paths, never executed, and deleted after analysis.
- **Distinction of Verification Findings:**
  1. *Signature verification failure* — cryptographic mismatch or untrusted `key_id`.
  2. *OCR content mismatch* — valid QR payload disagrees with visible document text.
  3. *Missing or unreadable QR code* — document lacks a decodable QR payload.
  4. *Visual anomaly detection* — heuristic/image indicator requiring human review.
- **Important Disclaimer:** OCR and image-analysis findings are indicators for review, not standalone proof of forgery.

---

## Development Status

**Milestone 0 — Project Foundation (Current)**  
Documentation, architecture, requirements, proposed API contracts, dependency manifests, and environment templates are established. Application feature implementation has not yet started.

---

## Future Enhancements (Post-MVP)

- Multi-institution onboarding and federated public-key directory
- Persistent document verification audit logs and history dashboard
- Dedicated institution admin portal and public verification portal
- Advanced pixel/ELA/copy-move image tampering detection
- Support for additional academic and identity document types
