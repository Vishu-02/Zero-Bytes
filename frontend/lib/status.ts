import type { OverallStatus, QrStatus, SignatureStatus } from "@/lib/contracts";

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

export interface StatusMeta {
  label: string;
  shortLabel: string;
  tone: StatusTone;
  description: string;
}

export function overallStatusMeta(status: OverallStatus): StatusMeta {
  switch (status) {
    case "verified":
      return {
        label: "Verified authentic",
        shortLabel: "Verified",
        tone: "success",
        description:
          "The backend reports a valid signature and visible content consistent with the signed payload.",
      };
    case "discrepancy_detected":
      return {
        label: "Discrepancy detected",
        shortLabel: "Discrepancy",
        tone: "warning",
        description:
          "The signed payload is authentic, but visible document text or regions require manual review.",
      };
    case "signature_invalid":
      return {
        label: "Signature invalid",
        shortLabel: "Invalid signature",
        tone: "danger",
        description:
          "The QR payload did not verify against a trusted issuer key. Do not trust the signed fields.",
      };
    case "qr_unreadable":
      return {
        label: "QR code unreadable",
        shortLabel: "QR unreadable",
        tone: "warning",
        description:
          "No decodable QR payload was found, so DocuProof could not complete cryptographic verification.",
      };
    case "visual_anomaly_review":
      return {
        label: "Manual review required",
        shortLabel: "Review required",
        tone: "warning",
        description:
          "Image or layout heuristics flagged regions for human review. This is not proof of forgery.",
      };
    default:
      return {
        label: "Verification status unknown",
        shortLabel: "Unknown",
        tone: "neutral",
        description:
          "The backend returned an unrecognized verification status.",
      };
  }
}

export function signatureStatusMeta(status: SignatureStatus): StatusMeta {
  switch (status) {
    case "valid":
      return {
        label: "Signature valid",
        shortLabel: "Valid",
        tone: "success",
        description: "The QR payload verifies against a trusted issuer public key.",
      };
    case "invalid":
      return {
        label: "Signature invalid",
        shortLabel: "Invalid",
        tone: "danger",
        description:
          "The signature does not verify. The signed payload must not be trusted.",
      };
    case "unknown_key":
      return {
        label: "Unknown issuer key",
        shortLabel: "Unknown key",
        tone: "warning",
        description:
          "The envelope references a key_id that is not in the trusted public-key registry.",
      };
    case "not_checked":
      return {
        label: "Signature not checked",
        shortLabel: "Not checked",
        tone: "neutral",
        description:
          "Cryptographic verification was skipped, usually because no QR payload was decoded.",
      };
    default:
      return {
        label: "Signature status unknown",
        shortLabel: "Unknown",
        tone: "neutral",
        description: "The backend returned an unrecognized signature status.",
      };
  }
}

export function qrStatusMeta(status: QrStatus): StatusMeta {
  switch (status) {
    case "decoded":
      return {
        label: "QR decoded",
        shortLabel: "Decoded",
        tone: "success",
        description: "A signed QR envelope was located and decoded.",
      };
    case "missing":
      return {
        label: "QR missing",
        shortLabel: "Missing",
        tone: "warning",
        description: "No QR code was located in the uploaded document.",
      };
    case "unreadable":
      return {
        label: "QR unreadable",
        shortLabel: "Unreadable",
        tone: "warning",
        description:
          "A QR-like region was found but could not be decoded reliably.",
      };
    case "malformed_payload":
      return {
        label: "Malformed QR payload",
        shortLabel: "Malformed",
        tone: "danger",
        description:
          "The QR code decoded, but its envelope did not match the expected structure.",
      };
    default:
      return {
        label: "QR status unknown",
        shortLabel: "Unknown",
        tone: "neutral",
        description: "The backend returned an unrecognized QR status.",
      };
  }
}

export function severityTone(severity?: string | null): StatusTone {
  switch ((severity ?? "").toLowerCase()) {
    case "critical":
    case "high":
      return "danger";
    case "medium":
      return "warning";
    case "low":
      return "info";
    default:
      return "neutral";
  }
}

export function statusToneToBadgeVariant(
  tone: StatusTone,
): "success" | "warning" | "danger" | "info" | "neutral" {
  return tone;
}
