import {
  OVERALL_STATUSES,
  QR_STATUSES,
  SIGNATURE_STATUSES,
  type AnnotatedPreview,
  type CanonicalCertificatePayload,
  type Discrepancy,
  type FieldComparison,
  type ForensicReport,
  type OverallStatus,
  type QrCheck,
  type QrStatus,
  type SignatureCheck,
  type SignatureStatus,
  type VerifyDocumentResponse,
  type VisualAnomaly,
} from "@/lib/contracts";

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value
    : null;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is string => typeof item === "string" && item.trim().length > 0,
  );
}

function normalizeOverallStatus(value: unknown): OverallStatus {
  if (
    typeof value === "string" &&
    (OVERALL_STATUSES as readonly string[]).includes(value)
  ) {
    return value as OverallStatus;
  }
  return "qr_unreadable";
}

function normalizeQrCheck(raw: unknown): QrCheck {
  if (!isRecord(raw)) {
    return {
      status: "unreadable",
      message: "No QR check details were returned.",
    };
  }

  let status: QrStatus = "unreadable";
  if (
    typeof raw.status === "string" &&
    (QR_STATUSES as readonly string[]).includes(raw.status)
  ) {
    status = raw.status as QrStatus;
  } else if (raw.decoded === true) {
    status = "decoded";
  } else if (raw.found === false) {
    status = "missing";
  }

  return {
    status,
    message: asString(raw.message, ""),
  };
}

function normalizeSignatureCheck(raw: unknown): SignatureCheck {
  if (!isRecord(raw)) {
    return {
      status: "not_checked",
      signature_valid: false,
      key_id: null,
      algorithm: null,
      message: "No signature check details were returned.",
    };
  }

  const signatureValid =
    typeof raw.signature_valid === "boolean"
      ? raw.signature_valid
      : typeof raw.valid === "boolean"
        ? raw.valid
        : false;

  let status: SignatureStatus = "not_checked";
  if (
    typeof raw.status === "string" &&
    (SIGNATURE_STATUSES as readonly string[]).includes(raw.status)
  ) {
    status = raw.status as SignatureStatus;
  } else if (signatureValid) {
    status = "valid";
  }

  return {
    status,
    signature_valid: signatureValid,
    key_id: asNonEmptyString(raw.key_id),
    algorithm: asNonEmptyString(raw.algorithm),
    message: asString(raw.message, ""),
  };
}

/**
 * Maps either the shared contract `CanonicalCertificatePayload` or the backend's
 * `CertificatePayload` (`document_id`, `student_name`, `course`, `grade`)
 * without fabricating missing fields.
 */
export function normalizeSignedPayload(
  raw: unknown,
): CanonicalCertificatePayload | null {
  if (!isRecord(raw)) return null;

  return {
    schema_version: asString(raw.schema_version, ""),
    certificate_id:
      asNonEmptyString(raw.certificate_id) ??
      asString(raw.document_id, ""),
    issuer_id: asString(raw.issuer_id, ""),
    key_id: asString(raw.key_id, ""),
    recipient_name:
      asNonEmptyString(raw.recipient_name) ??
      asString(raw.student_name, ""),
    student_id: asString(raw.student_id, ""),
    institution_name: asString(raw.institution_name, ""),
    program_name:
      asNonEmptyString(raw.program_name) ??
      asString(raw.course, ""),
    degree_or_credential: asString(raw.degree_or_credential, ""),
    grade_or_score:
      asNonEmptyString(raw.grade_or_score) ??
      asString(raw.grade, ""),
    issue_date: asString(raw.issue_date, ""),
  };
}

export function normalizeForensicReport(raw: unknown): ForensicReport {
  if (!isRecord(raw)) {
    return {
      verdict_label: "",
      summary: "",
      disclaimer: "",
      checks_performed: [],
    };
  }

  const report: ForensicReport = {
    verdict_label: asString(raw.verdict_label, ""),
    summary: asString(raw.summary, ""),
    disclaimer: asString(raw.disclaimer, ""),
    checks_performed: asStringArray(raw.checks_performed),
  };

  const ocrStatus = asNonEmptyString(raw.ocr_status);
  if (ocrStatus) {
    report.ocr_status = ocrStatus;
  }

  return report;
}

function normalizeAnnotatedPreview(raw: unknown): AnnotatedPreview | null {
  if (!isRecord(raw)) return null;
  const imageBase64 = asNonEmptyString(raw.image_base64);
  if (!imageBase64) return null;

  return {
    mime_type: asString(raw.mime_type, "image/png"),
    width: typeof raw.width === "number" ? raw.width : 0,
    height: typeof raw.height === "number" ? raw.height : 0,
    image_base64: imageBase64,
  };
}

/**
 * Normalizes a raw `POST /api/v1/documents/verify` payload from FastAPI into a
 * guaranteed-safe `VerifyDocumentResponse` so partial or mismatched backend
 * responses cannot cause runtime TypeErrors in the results UI.
 */
export function normalizeVerifyResponse(
  raw: unknown,
): VerifyDocumentResponse {
  const data = isRecord(raw) ? raw : {};

  return {
    verification_id: asString(data.verification_id, "unknown"),
    overall_status: normalizeOverallStatus(data.overall_status),
    qr_check: normalizeQrCheck(data.qr_check),
    signature_check: normalizeSignatureCheck(data.signature_check),
    signed_payload: normalizeSignedPayload(data.signed_payload),
    field_comparisons: Array.isArray(data.field_comparisons)
      ? (data.field_comparisons as FieldComparison[])
      : [],
    discrepancies: Array.isArray(data.discrepancies)
      ? (data.discrepancies as Discrepancy[])
      : [],
    visual_anomalies: Array.isArray(data.visual_anomalies)
      ? (data.visual_anomalies as VisualAnomaly[])
      : [],
    annotated_preview: normalizeAnnotatedPreview(data.annotated_preview),
    forensic_report: normalizeForensicReport(data.forensic_report),
  };
}
