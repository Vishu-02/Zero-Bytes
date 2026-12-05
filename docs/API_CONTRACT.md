# DocuProof — API and Data Contracts

> **CONTRACT STATUS: PROPOSED SPECIFICATION (Pre-Implementation)**  
> These schemas and endpoints represent the agreed target contract between Frontend (Vivek), Backend/Crypto (Vishwas), and OCR/Forensics (Yakub). Behavior is not yet implemented and will be confirmed during Milestone 1–3 integration testing.

**Base Path:** `/api/v1`  
**Content Types:** `application/json` (issuance, health, errors) and `multipart/form-data` (verification upload)

---

## 1. Shared Data Structures

### 1.1 Canonical Certificate Payload

This structure is serialized deterministically (`UTF-8`, sorted keys, `separators=(",", ":")`) before Ed25519 signing.

```json
{
  "schema_version": "1.0",
  "certificate_id": "CERT-2026-0001",
  "issuer_id": "demo-university",
  "key_id": "issuer-ed25519-2026-v1",
  "recipient_name": "Aarav Sharma",
  "student_id": "STU-2026-1042",
  "institution_name": "Zero-Bytes Institute of Technology",
  "program_name": "B.Tech Computer Science",
  "degree_or_credential": "Bachelor of Technology",
  "grade_or_score": "9.14 CGPA",
  "issue_date": "2026-05-15"
}
```

### 1.2 Signed QR Envelope

Encoded as compact JSON inside the embedded QR code:

```json
{
  "payload": {
    "certificate_id": "CERT-2026-0001",
    "degree_or_credential": "Bachelor of Technology",
    "grade_or_score": "9.14 CGPA",
    "institution_name": "Zero-Bytes Institute of Technology",
    "issue_date": "2026-05-15",
    "issuer_id": "demo-university",
    "key_id": "issuer-ed25519-2026-v1",
    "program_name": "B.Tech Computer Science",
    "recipient_name": "Aarav Sharma",
    "schema_version": "1.0",
    "student_id": "STU-2026-1042"
  },
  "algorithm": "Ed25519",
  "signature": "<base64url-encoded-64-byte-signature>"
}
```

---

## 2. Endpoints (Proposed)

### 2.1 `GET /api/v1/health`

Checks backend availability, Tesseract OCR binary readiness, and loaded issuer public keys.

**Response (`200 OK`):**
```json
{
  "status": "ok",
  "service": "docuproof-backend",
  "version": "0.1.0",
  "checks": {
    "tesseract_available": true,
    "tesseract_version": "5.5.1",
    "signing_key_loaded": true,
    "active_key_id": "issuer-ed25519-2026-v1"
  }
}
```

---

### 2.2 `POST /api/v1/documents/issue`

Generates a canonical certificate payload, signs it with Ed25519, embeds the signed QR code into a generated PDF, and returns metadata plus the PDF artifact.

**Request (`application/json`):**

| Field | Type | Required | Validation Rules |
|---|---|---|---|
| `recipient_name` | `string` | Yes | Trimmed, `2..120` chars |
| `student_id` | `string` | Yes | Trimmed, `2..64` chars, alphanumeric/hyphen/underscore |
| `institution_name` | `string` | Yes | Trimmed, `2..150` chars |
| `program_name` | `string` | Yes | Trimmed, `2..150` chars |
| `degree_or_credential` | `string` | Yes | Trimmed, `2..120` chars |
| `grade_or_score` | `string` | Yes | Trimmed, `1..40` chars |
| `issue_date` | `string` | Yes | ISO 8601 date `YYYY-MM-DD` |
| `certificate_id` | `string` | No | Optional; backend generates `CERT-<year>-<short-id>` if omitted |

**Example Request:**
```json
{
  "recipient_name": "Aarav Sharma",
  "student_id": "STU-2026-1042",
  "institution_name": "Zero-Bytes Institute of Technology",
  "program_name": "B.Tech Computer Science",
  "degree_or_credential": "Bachelor of Technology",
  "grade_or_score": "9.14 CGPA",
  "issue_date": "2026-05-15"
}
```

**Response (`201 Created`):**
```json
{
  "certificate_id": "CERT-2026-8F3A1C",
  "key_id": "issuer-ed25519-2026-v1",
  "algorithm": "Ed25519",
  "signature": "<base64url-signature>",
  "canonical_payload": {
    "schema_version": "1.0",
    "certificate_id": "CERT-2026-8F3A1C",
    "issuer_id": "demo-university",
    "key_id": "issuer-ed25519-2026-v1",
    "recipient_name": "Aarav Sharma",
    "student_id": "STU-2026-1042",
    "institution_name": "Zero-Bytes Institute of Technology",
    "program_name": "B.Tech Computer Science",
    "degree_or_credential": "Bachelor of Technology",
    "grade_or_score": "9.14 CGPA",
    "issue_date": "2026-05-15"
  },
  "pdf_filename": "CERT-2026-8F3A1C.pdf",
  "pdf_mime_type": "application/pdf",
  "pdf_base64": "<base64-encoded-pdf-bytes>"
}
```

---

### 2.3 `POST /api/v1/documents/verify`

Accepts an uploaded PDF or image certificate, runs QR decoding, Ed25519 signature verification, PDF/OCR text extraction, field-level comparison, suspicious-region highlighting, and forensic reporting.

**Request (`multipart/form-data`):**

| Field | Type | Required | Validation Rules |
|---|---|---|---|
| `file` | `UploadFile` | Yes | Extensions `.pdf`, `.png`, `.jpg`, `.jpeg`; magic-byte verified; max `10 MB` |

**Response (`200 OK`):**

```json
{
  "verification_id": "ver_01J...",
  "overall_status": "discrepancy_detected",
  "qr_check": {
    "status": "decoded",
    "message": "QR code successfully located and decoded."
  },
  "signature_check": {
    "status": "valid",
    "signature_valid": true,
    "key_id": "issuer-ed25519-2026-v1",
    "algorithm": "Ed25519",
    "message": "Ed25519 signature verified against trusted issuer public key."
  },
  "signed_payload": {
    "schema_version": "1.0",
    "certificate_id": "CERT-2026-8F3A1C",
    "issuer_id": "demo-university",
    "key_id": "issuer-ed25519-2026-v1",
    "recipient_name": "Aarav Sharma",
    "student_id": "STU-2026-1042",
    "institution_name": "Zero-Bytes Institute of Technology",
    "program_name": "B.Tech Computer Science",
    "degree_or_credential": "Bachelor of Technology",
    "grade_or_score": "9.14 CGPA",
    "issue_date": "2026-05-15"
  },
  "field_comparisons": [
    {
      "field": "recipient_name",
      "signed_value": "Aarav Sharma",
      "extracted_value": "Aarav Sharma",
      "match": true,
      "similarity": 1.0,
      "ocr_confidence": 0.96,
      "bounding_box": { "page": 1, "x": 0.22, "y": 0.34, "width": 0.31, "height": 0.04 }
    },
    {
      "field": "grade_or_score",
      "signed_value": "9.14 CGPA",
      "extracted_value": "9.85 CGPA",
      "match": false,
      "similarity": 0.78,
      "ocr_confidence": 0.94,
      "bounding_box": { "page": 1, "x": 0.25, "y": 0.58, "width": 0.18, "height": 0.04 }
    }
  ],
  "discrepancies": [
    {
      "code": "OCR_CONTENT_MISMATCH",
      "severity": "high",
      "field": "grade_or_score",
      "description": "Visible document text ('9.85 CGPA') does not match signed payload ('9.14 CGPA').",
      "bounding_box": { "page": 1, "x": 0.25, "y": 0.58, "width": 0.18, "height": 0.04 }
    }
  ],
  "visual_anomalies": [],
  "annotated_preview": {
    "mime_type": "image/png",
    "width": 1654,
    "height": 2339,
    "image_base64": "<base64-encoded-png-with-highlighted-regions>"
  },
  "forensic_report": {
    "verdict_label": "Discrepancy Detected — Manual Review Required",
    "summary": "The QR code carries a valid Ed25519 signature from issuer key 'issuer-ed25519-2026-v1', confirming the signed payload is authentic. However, visible text extracted from the document for 'grade_or_score' ('9.85 CGPA') contradicts the signed value ('9.14 CGPA').",
    "disclaimer": "OCR and visual anomaly detections are indicators for human review and do not independently constitute legal or mathematical proof of forgery.",
    "checks_performed": [
      "file_validation",
      "qr_decoding",
      "ed25519_signature_verification",
      "pdf_and_ocr_extraction",
      "field_comparison",
      "region_annotation"
    ]
  }
}
```

#### Allowed Enums (`overall_status`, `qr_check.status`, `signature_check.status`)

- `overall_status`: `"verified"` | `"discrepancy_detected"` | `"signature_invalid"` | `"qr_unreadable"` | `"visual_anomaly_review"`
- `qr_check.status`: `"decoded"` | `"missing"` | `"unreadable"` | `"malformed_payload"`
- `signature_check.status`: `"valid"` | `"invalid"` | `"unknown_key"` | `"not_checked"`
- `bounding_box`: Normalized page coordinates (`0.0` to `1.0` relative to rendered page width/height) so frontend overlays scale cleanly at any viewport size.

---

## 3. Standard Error Response Schema

All `4xx` and `5xx` API errors must return a consistent JSON structure:

```json
{
  "error": {
    "code": "INVALID_FILE_TYPE",
    "message": "Uploaded file must be a valid PDF, PNG, or JPEG document.",
    "details": {
      "allowed_extensions": [".pdf", ".png", ".jpg", ".jpeg"],
      "max_bytes": 10485760
    }
  },
  "request_id": "req_01J..."
}
```

### Standard Error Codes

| HTTP Status | Error Code | Trigger |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Invalid JSON input or missing required fields |
| `400` | `INVALID_FILE_TYPE` | Unsupported extension or magic-byte mismatch |
| `413` | `FILE_TOO_LARGE` | File exceeds `MAX_UPLOAD_BYTES` (`10 MB` default) |
| `422` | `UNPROCESSABLE_DOCUMENT` | Corrupted PDF/image that cannot be opened or rendered |
| `500` | `INTERNAL_ERROR` | Unexpected server processing failure |

---

## 4. Integration Expectations

- **CORS:** Backend allows configured `CORS_ORIGINS` (default `http://localhost:3000`) for local Next.js integration.
- **Timeouts:** Frontend upload client should allow at least `30000 ms` timeout for `POST /api/v1/documents/verify` to accommodate OCR on larger PDFs.
- **Schema Parity:** Frontend Zod validation schemas (`frontend/lib/`) and backend Pydantic models (`backend/app/api/`) must mirror the field names, lengths, and enum values defined in this document.
- **Shared Contract Changes:** Any modification to endpoints, field names, or status enums requires updating this document and notifying all three owners before implementation changes are merged to `main`.
