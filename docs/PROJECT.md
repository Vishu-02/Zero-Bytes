# DocuProof — Project Brief

**Project Name:** DocuProof  
**Team:** Zero-Bytes  
**Problem Statement:** PS 04 — Digital Identity & Document Authenticity Checker  
**Repository:** https://github.com/viveksingaraddi/Zero-Bytes

---

## 1. Problem Statement

Educational certificates and academic records are frequently shared as PDFs or scanned images, making them vulnerable to unauthorized edits (such as altering a recipient's name, grade, degree, or issue date) using standard PDF or image editors. Visual inspection alone cannot reliably detect subtle tampering, and traditional verification workflows require slow manual outreach to the issuing institution.

## 2. Proposed Solution

**DocuProof** is a digital document authentication platform that enables educational institutions to issue cryptographically signed PDF certificates and enables any verifier to inspect a submitted certificate for both **cryptographic validity** and **visible-content integrity**.

Each issued certificate embeds a QR code carrying a canonical JSON payload signed with the issuer's **Ed25519** private key. During verification, DocuProof:

1. Decodes the embedded QR code and verifies the Ed25519 signature against the trusted issuer public key.
2. Extracts visible document text via PDF text parsing and OCR.
3. Compares the visible extracted fields against the authenticated signed payload.
4. Identifies mismatches or visual anomalies, highlights suspicious regions on the document, and generates an explainable forensic summary report.

> **Core Principle:** A valid QR signature authenticates the signed payload itself, not the surrounding PDF pixels. Verification must independently compare visible document content against the authenticated payload.

---

## 3. Objectives

- Provide a simple issuance workflow that generates verifiable, QR-embedded educational certificates from structured data.
- Guarantee payload integrity and issuer authenticity using Ed25519 digital signatures over canonical JSON.
- Detect post-issuance tampering where visible document text diverges from the signed payload, even if a valid QR code is preserved or transplanted.
- Present clear, non-technical verification results and region-highlighted forensic reports suitable for institutional reviewers and end users.

---

## 4. Core Features

### MVP Scope (Mandatory)

1. Certificate issuance interface for structured educational records.
2. Canonical JSON serialization of certificate metadata.
3. Ed25519 digital signature generation and `key_id` tagging.
4. QR-code generation and embedding into generated PDF certificates.
5. Document upload interface for verification (PDF / image).
6. QR-code decoding and Ed25519 public-key signature verification.
7. PDF text extraction and OCR extraction of visible certificate fields.
8. Field-level comparison between extracted visible text and the signed payload.
9. Discrepancy detection and suspicious-region bounding-box highlighting.
10. Verification result dashboard and forensic summary report.

### Expected Demo Scenarios

- **Scenario A — Authentic Document:** Issue a certificate, upload the original PDF, verify the Ed25519 signature and OCR field match, and display a green authentic result.
- **Scenario B — Tampered Document:** Modify a student's name, grade, or issue date in the original PDF, upload the modified file, detect the mismatch/inconsistency, highlight the suspicious region(s), and present a clear forensic report.

---

## 5. Team Responsibilities & Module Ownership

| Team Member | Role | Owned Modules & Responsibilities |
|---|---|---|
| **Vivek** | Team Lead, Frontend & Integration | Overall architecture, Next.js frontend & dashboard, UX, API integration, shared contract coordination, end-to-end testing, final demo preparation |
| **Vishwas** | Backend & Cryptography | FastAPI backend core, canonical JSON schema, Ed25519 key management/signing/verification, QR generation & decoding, PDF certificate generation, security testing |
| **Yakub** | OCR & Forensic Detection | OCR integration (Tesseract), PDF/image text extraction, signed-payload vs. visible-text comparison, discrepancy detection, image processing, suspicious-region highlighting, forensic report logic |

---

## 6. MVP Boundaries (Out of Scope for Initial Release)

The following capabilities are planned as **Future Enhancements** and are explicitly excluded from the MVP:

- Multi-institution onboarding, tenant isolation, and federated key registry
- Persistent verification audit history and institution admin portals
- Public self-service verification portal with external user accounts
- Deep-learning / ELA / copy-move advanced image forgery detection beyond structured field/region forensics
- Non-educational document templates (e.g., government IDs, financial statements)
