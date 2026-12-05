# DocuProof — System Architecture

**Project Name:** DocuProof  
**Team:** Zero-Bytes  
**Architectural Style:** Modular Monolith (Next.js Frontend + FastAPI Backend)

---

## 1. Architectural Overview

DocuProof is designed as a **modular monolith** consisting of:

1. **Frontend Web Application (`frontend/`, Next.js + TypeScript):** Provides the certificate issuance workflow, document upload interface, verification dashboard, highlighted discrepancy viewer, and forensic report presentation.
2. **Backend API & Processing Engine (`backend/app/`, FastAPI + Python 3):** Exposes versioned REST endpoints (`/api/v1/*`) and coordinates cryptographic signing/verification, PDF/QR generation, OCR extraction, field comparison, image annotation, and forensic reporting.
3. **Local Persistence (`SQLite`):** Stores minimal issuer key registry metadata and issued certificate reference records (optional/non-sensitive metadata). Uploaded verification files are processed ephemerally and deleted immediately after analysis.

This avoids unnecessary microservice orchestration overhead during the hackathon while enforcing strict code-level module boundaries between team members.

```mermaid
flowchart LR
    User["User / Institution Admin"] --> FE["Next.js Frontend (Vivek)"]
    FE -->|"REST JSON / Multipart Upload"| API["FastAPI Router Layer (Vishwas)"]

    subgraph Backend["FastAPI Modular Monolith"]
        API --> Issuance["Issuance & PDF Engine (Vishwas)"]
        API --> Crypto["Ed25519 & Canonical JSON (Vishwas)"]
        API --> Verifier["Verification Orchestrator (Yakub)"]
        Verifier --> Crypto
        Verifier --> OCR["PyMuPDF + Tesseract OCR (Yakub)"]
        OCR --> Forensics["Field Comparison & Region Highlighting (Yakub)"]
        Forensics --> Reports["Forensic Report Builder (Yakub)"]
        Issuance --> DB[("SQLite Key / Issuance Store")]
        Crypto --> DB
    end
```

---

## 2. Technology Stack & Key Decisions

| Layer | Technology | Rationale |
|---|---|---|
| **Frontend** | Next.js 16, React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Lucide, React Hook Form, Zod, Axios | Type-safe App Router UI, fast form validation matching backend contracts, accessible dashboard components |
| **Backend API** | FastAPI, Uvicorn, Pydantic v2, `python-multipart` | High-performance async/sync REST API, automatic OpenAPI docs, strict schema validation |
| **Cryptography** | `cryptography` (Ed25519), canonical JSON (`json.dumps(..., sort_keys=True, separators=(",", ":"))`) | Fast, compact 64-byte signatures ideal for QR payloads; deterministic signing input |
| **QR & PDF** | `qrcode`, `opencv-python`, `PyMuPDF` (`fitz`), `pillow` | Single-library PDF creation/rasterization (`PyMuPDF`), reliable QR encoding (`qrcode`) and decoding (`OpenCV`) |
| **OCR Engine (Selected)** | **Tesseract OCR (`pytesseract` + system `tesseract 5.x`)** | Selected over PaddleOCR: lightweight OS package (`~few MB` vs. multi-GB deep-learning runtime), deterministic local execution on CPU, proven compatibility with Python 3.11–3.14, and accurate word/line bounding boxes (`image_to_data`) for structured certificates |
| **Database** | SQLite (`sqlite3`) | Zero-configuration local persistence for public key registry (`key_id` -> public key) and issued certificate IDs |

---

## 3. Module Boundaries & Ownership

| Directory / Module | Owner | Responsibility |
|---|---|---|
| `frontend/` | **Vivek** | Pages, dashboard components, API client, Zod schemas, E2E integration tests |
| `shared/` | **Vivek** (coordinated with Vishwas & Yakub) | Canonical JSON schema definitions and API contract reference types |
| `backend/app/main.py` & `backend/app/api/` | **Vishwas** | FastAPI app setup, CORS, upload validation, route handlers (`/health`, `/documents/issue`, `/documents/verify`) |
| `backend/app/crypto/` | **Vishwas** | Ed25519 key loading/generation, canonical JSON serialization, signing, signature verification |
| `backend/app/issuance/` | **Vishwas** | QR payload encoding, QR image rendering, PDF certificate layout & generation |
| `backend/app/verification/` | **Yakub** | Verification pipeline orchestration combining QR check, OCR extraction, and forensic comparison |
| `backend/app/ocr/` | **Yakub** | PDF page rasterization (PyMuPDF), selectable PDF text extraction, Tesseract OCR (`pytesseract`) with word bounding boxes |
| `backend/app/forensics/` | **Yakub** | Payload-to-visible-text normalization & matching, discrepancy detection, visual anomaly checks, Pillow/OpenCV bounding-box highlighting |
| `backend/app/reports/` | **Yakub** | Structured forensic report synthesis and human-readable summary generation |

---

## 4. Document Issuance Flow

1. Admin submits certificate details from the Next.js Issuance UI (`POST /api/v1/documents/issue`).
2. FastAPI validates the request with Pydantic and passes fields to the Issuance module.
3. Crypto module constructs the canonical JSON payload (`schema_version`, `certificate_id`, `issuer_id`, `key_id`, and certificate fields) with sorted keys and compact UTF-8 encoding.
4. Crypto module signs the canonical JSON bytes using the backend-only Ed25519 private key.
5. Issuance module packs the signed envelope (`payload` + `signature`) into a QR code (`qrcode`) and renders the printable PDF certificate (`PyMuPDF`) containing both visible fields and the QR code.
6. Backend returns certificate metadata and downloadable PDF content to the frontend.

```mermaid
sequenceDiagram
    actor Admin as "Institution Admin"
    participant FE as "Next.js UI"
    participant API as "FastAPI /documents/issue"
    participant Crypto as "Crypto Module (Ed25519)"
    participant PDF as "Issuance & QR Module"

    Admin->>FE: Fill certificate form and submit
    FE->>API: POST /api/v1/documents/issue (JSON)
    API->>Crypto: Build canonical JSON + sign with private key (key_id)
    Crypto-->>API: Signed envelope (payload + Ed25519 signature)
    API->>PDF: Generate QR image + render certificate PDF
    PDF-->>API: Certificate PDF bytes
    API-->>FE: 200 OK (metadata, key_id, signature, PDF base64/download)
    FE-->>Admin: Preview metadata & download PDF
```

---

## 5. Document Verification & Forensic Flow

1. User uploads a PDF or image certificate (`POST /api/v1/documents/verify`).
2. FastAPI validates extension, MIME type, magic bytes, and size (`<= 10 MB`), writing only to an ephemeral UUID temp path cleaned up in a `finally` block.
3. First page (or uploaded image) is rendered to a high-DPI image (`PyMuPDF` + `Pillow`).
4. **QR & Crypto Path:** OpenCV detects and decodes the QR envelope. If present, Crypto looks up the trusted public key by `key_id`, canonicalizes the payload, and verifies the Ed25519 signature **before trusting any payload values**.
5. **OCR & Text Extraction Path:** `PyMuPDF` extracts embedded PDF text (if PDF) and `pytesseract` (`image_to_data`) extracts visible text tokens and bounding boxes from the rendered image.
6. **Forensic Comparison Path:** Forensics normalizes and compares each signed payload field against extracted visible text, records mismatches or missing fields, checks for visual anomalies (e.g., overlapping/inconsistent text regions or image artifacts around key fields), and renders bounding-box highlights onto a preview image.
7. **Report Synthesis:** Reports module compiles the final `overall_status`, field comparison table, annotated image, and human-readable forensic summary.

```mermaid
flowchart TD
    Upload["Uploaded File (PDF / PNG / JPG)"] --> Validate["Validate Type, Magic Bytes, Size <= 10 MB"]
    Validate --> Render["Render Page Image (PyMuPDF / Pillow)"]
    Render --> QRDecode["Decode QR Code (OpenCV)"]
    Render --> OCRExtract["Extract Visible Text + BBoxes (PyMuPDF + Tesseract)"]

    QRDecode -->|"QR Found"| SigCheck{"Verify Ed25519 Signature via key_id"}
    QRDecode -->|"No / Unreadable QR"| NoQR["Status: QR Missing or Unreadable"]

    SigCheck -->|"Invalid Signature"| BadSig["Status: Signature Verification Failed"]
    SigCheck -->|"Valid Signature"| Compare["Compare Signed Payload vs. Visible OCR Text"]

    OCRExtract --> Compare
    Compare -->|"All Fields Match & No Anomalies"| Verified["Status: Verified Authentic"]
    Compare -->|"Mismatch or Visual Anomaly"| Highlight["Draw Bounding Boxes + Build Forensic Report"]
    Highlight --> Review["Status: Discrepancy / Anomaly Detected"]

    NoQR --> Report["Return Forensic Summary & Cleanup Temp Files"]
    BadSig --> Report
    Verified --> Report
    Review --> Report
```

---

## 6. Security Architecture

### Key Management & Signing Rules
- **Algorithm:** Ed25519 (`cryptography.hazmat.primitives.asymmetric.ed25519`).
- **Canonicalization:** Deterministic UTF-8 JSON with sorted keys and compact separators (`(",", ":")`) prior to signing and verification.
- **Private Key Isolation:** Private keys live strictly on the backend (loaded via environment path or local secret store outside Git). Never exposed to Next.js client code, public API responses, or QR payloads.
- **Key Identification:** Every signed envelope includes `key_id` so the verifier resolves the correct trusted public key and supports key rotation.
- **Trust Order:** Signature verification MUST succeed before any QR payload field is treated as authoritative.

### Upload Hardening
- Allowlist extensions (`.pdf`, `.png`, `.jpg`, `.jpeg`) and verify file magic bytes (`%PDF-`, PNG signature, JPEG SOI).
- Enforce maximum upload size (`MAX_UPLOAD_BYTES`, default `10 MB`).
- Never use client-supplied filenames on disk; generate UUID temporary filenames inside an isolated temp directory to eliminate path traversal.
- Never execute uploaded files, PDF JavaScript actions, or external links.
- Delete temporary files immediately after verification (`try ... finally`).

### Verification Outcome Distinction (Mandatory)

DocuProof strictly separates four distinct diagnostic states so reviewers never misinterpret findings:

| Outcome | Meaning | Security Interpretation |
|---|---|---|
| **1. Signature Verification Failure** | QR payload signature does not verify against the trusted public key for `key_id`, or `key_id` is unknown. | **Cryptographic failure:** Payload was modified after signing, forged without the private key, or signed by an untrusted key. |
| **2. OCR Content Mismatch** | Signature is valid (QR payload is authentic), **but** visible text extracted from the document differs from the signed payload. | **Content discrepancy:** Strong indicator that visible document fields (e.g., name, grade, date) were edited or that a valid QR was transplanted onto a different document. |
| **3. Missing or Unreadable QR Code** | No QR code could be located or decoded from the document. | **Unverifiable via DocuProof:** Document may be a cropped/low-resolution scan, a non-DocuProof certificate, or stripped of its QR code. |
| **4. Visual Anomaly Detection** | Image/layout heuristics flag suspicious regions (e.g., localized contrast/blurring mismatch, bounding-box misalignment, or low OCR confidence on critical fields). | **Indicator for human review:** Suggests possible visual tampering, **not** standalone conclusive proof of forgery. |
