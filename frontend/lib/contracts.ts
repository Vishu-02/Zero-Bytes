/**
 * DocuProof API contracts.
 *
 * Source of truth: `docs/API_CONTRACT.md` (status: PROPOSED, pre-implementation).
 * Field names, enums, and validation rules must stay in sync with the backend
 * Pydantic models and the shared contract document.
 *
 * Integration note: the contract examples show fully populated objects. Until
 * the backend confirms nullability for failure paths (e.g. no QR code decoded),
 * this client treats payload/preview fields as nullable so a partial response
 * cannot crash the UI. These nullability decisions are flagged in
 * `frontend/README.md` and must be confirmed before integration sign-off.
 */

export const OVERALL_STATUSES = [
  "verified",
  "discrepancy_detected",
  "signature_invalid",
  "qr_unreadable",
  "visual_anomaly_review",
] as const;

export type OverallStatus = (typeof OVERALL_STATUSES)[number];

export const QR_STATUSES = [
  "decoded",
  "missing",
  "unreadable",
  "malformed_payload",
] as const;

export type QrStatus = (typeof QR_STATUSES)[number];

export const SIGNATURE_STATUSES = [
  "valid",
  "invalid",
  "unknown_key",
  "not_checked",
] as const;

export type SignatureStatus = (typeof SIGNATURE_STATUSES)[number];

/** Canonical certificate payload signed by the issuer (section 1.1). */
export interface CanonicalCertificatePayload {
  schema_version: string;
  certificate_id: string;
  issuer_id: string;
  key_id: string;
  recipient_name: string;
  student_id: string;
  institution_name: string;
  program_name: string;
  degree_or_credential: string;
  grade_or_score: string;
  issue_date: string;
}

/** `POST /api/v1/documents/issue` request body. */
export interface IssueCertificateRequest {
  recipient_name: string;
  student_id: string;
  institution_name: string;
  program_name: string;
  degree_or_credential: string;
  grade_or_score: string;
  issue_date: string;
  /** Optional; the backend generates `CERT-<year>-<short-id>` when omitted. */
  certificate_id?: string;
}

/** `POST /api/v1/documents/issue` success response. */
export interface IssueCertificateResponse {
  certificate_id: string;
  key_id: string;
  algorithm: string;
  signature: string;
  canonical_payload: CanonicalCertificatePayload;
  pdf_filename: string;
  pdf_mime_type: string;
  /** Standard base64-encoded PDF bytes. */
  pdf_base64: string;
  /** Optional base64-encoded QR PNG returned by the backend. */
  qr_image_base64?: string;
}

/** `GET /api/v1/health` response. */
export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  checks: {
    tesseract_available: boolean;
    tesseract_version: string;
    signing_key_loaded: boolean;
    active_key_id: string;
  };
}

export interface BoundingBox {
  /** 1-based page number. Coordinates are normalized 0..1. */
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface QrCheck {
  status: QrStatus;
  message: string;
}

export interface SignatureCheck {
  status: SignatureStatus;
  signature_valid: boolean;
  key_id?: string | null;
  algorithm?: string | null;
  message: string;
}

export interface FieldComparison {
  field: string;
  signed_value: string;
  extracted_value: string | null;
  match: boolean;
  /** 0..1 similarity score from the forensic comparison. */
  similarity: number;
  /** 0..1 OCR confidence score. */
  ocr_confidence: number;
  bounding_box?: BoundingBox | null;
}

export interface Discrepancy {
  code: string;
  severity: string;
  field?: string | null;
  description: string;
  bounding_box?: BoundingBox | null;
}

/**
 * Shape not fully specified in the proposed contract (the example only shows
 * an empty array). Kept permissive and intentionally displayed defensively.
 */
export interface VisualAnomaly {
  code?: string;
  severity?: string;
  field?: string | null;
  description: string;
  bounding_box?: BoundingBox | null;
}

export interface AnnotatedPreview {
  mime_type: string;
  width: number;
  height: number;
  /** Standard base64-encoded PNG with highlighted regions. */
  image_base64: string;
}

export interface ForensicReport {
  verdict_label: string;
  summary: string;
  disclaimer: string;
  checks_performed: string[];
  ocr_status?: string | null;
}

export interface UnifiedFinding {
  finding_id: string;
  category: string;
  description: string;
  original_value?: string | null;
  modified_value?: string | null;
  page?: number | null;
  bounding_box?: BoundingBox | null;
  severity: string;
  confidence: number;
  source_module: string;
}

export interface RiskAssessment {
  risk_score: number;
  risk_classification: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  explanation: string;
}

export interface CombinedForensicsSummary {
  report_id: string;
  submitted_document_id: string;
  reference_document_id?: string | null;
  analysis_status: string;
  risk_assessment: RiskAssessment;
  findings: UnifiedFinding[];
  limitations: string[];
  disclaimer: string;
}

/** `POST /api/v1/documents/verify` success response. */
export interface VerifyDocumentResponse {
  verification_id: string;
  overall_status: OverallStatus;
  qr_check: QrCheck;
  signature_check: SignatureCheck;
  signed_payload?: CanonicalCertificatePayload | null;
  field_comparisons: FieldComparison[];
  discrepancies: Discrepancy[];
  visual_anomalies: VisualAnomaly[];
  annotated_preview?: AnnotatedPreview | null;
  forensic_report: ForensicReport;
  combined_forensics?: CombinedForensicsSummary | null;
}

/** Standard error envelope (section 3). */
export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  request_id?: string;
}

export type UserRole = "issuer" | "verifier";

export interface AuthUserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  institution_id?: string | null;
  institution_name?: string | null;
  is_active: boolean;
  created_at?: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
  remember_me?: boolean;
  requested_role?: UserRole;
}

export interface LoginResponse {
  access_token: string;
  refresh_token?: string | null;
  token_type: string;
  expires_in?: number | null;
  expires_at?: number | null;
  remember_me: boolean;
  user: AuthUserProfile;
}

export interface RegisterVerifierRequest {
  email: string;
  password: string;
  full_name: string;
}

export interface ForgotPasswordRequest {
  email: string;
}
