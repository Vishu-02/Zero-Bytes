import {
  Eye,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

import type { OverallStatus, QrStatus, SignatureStatus } from "@/lib/contracts";

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

/** Four unified UI statuses across tables, KPIs, charts, and badges. */
export type UnifiedStatusKey =
  | "authentic"
  | "tampered"
  | "unverifiable"
  | "needs_review";

export interface StatusMeta {
  key?: UnifiedStatusKey;
  label: string;
  shortLabel: string;
  reason?: string;
  tone: StatusTone;
  icon: LucideIcon;
  description: string;
}

export const UNIFIED_STATUS_META: Record<UnifiedStatusKey, StatusMeta> = {
  authentic: {
    key: "authentic",
    label: "Authentic",
    shortLabel: "Authentic",
    tone: "success",
    icon: ShieldCheck,
    description:
      "The signature is valid and visible content matches the signed payload.",
  },
  tampered: {
    key: "tampered",
    label: "Tampered",
    shortLabel: "Tampered",
    tone: "danger",
    icon: ShieldAlert,
    description:
      "Cryptographic signature failed or visible document content contradicts the signed payload.",
  },
  unverifiable: {
    key: "unverifiable",
    label: "Unverifiable",
    shortLabel: "Unverifiable",
    tone: "neutral",
    icon: HelpCircle,
    description:
      "No decodable QR payload or trusted signature was available to verify.",
  },
  needs_review: {
    key: "needs_review",
    label: "Needs review",
    shortLabel: "Needs review",
    tone: "warning",
    icon: Eye,
    description:
      "Image or layout heuristics flagged regions for human review. This is not proof of forgery.",
  },
};

export function overallStatusMeta(
  status: OverallStatus,
  reasonOverride?: string,
): StatusMeta {
  switch (status) {
    case "verified":
      return {
        ...UNIFIED_STATUS_META.authentic,
        reason: reasonOverride,
      };
    case "discrepancy_detected":
      return {
        ...UNIFIED_STATUS_META.tampered,
        reason: reasonOverride ?? "Content mismatch",
        description:
          "The signed payload is authentic, but visible document text contradicts signed fields.",
      };
    case "signature_invalid":
      return {
        ...UNIFIED_STATUS_META.tampered,
        reason: reasonOverride ?? "Signature invalid",
        description:
          "The QR payload did not verify against a trusted issuer key. Do not trust the signed fields.",
      };
    case "qr_unreadable":
      return {
        ...UNIFIED_STATUS_META.unverifiable,
        reason: reasonOverride ?? "QR unreadable",
        description:
          "No decodable QR payload was found, so DocuProof could not complete cryptographic verification.",
      };
    case "visual_anomaly_review":
      return {
        ...UNIFIED_STATUS_META.needs_review,
        reason: reasonOverride ?? "Visual anomaly",
      };
    default:
      return {
        label: "Verification status unknown",
        shortLabel: "Unknown",
        tone: "neutral",
        icon: HelpCircle,
        description:
          "The backend returned an unrecognized verification status.",
      };
  }
}

export function signatureStatusMeta(status: SignatureStatus): StatusMeta {
  switch (status) {
    case "valid":
      return {
        ...UNIFIED_STATUS_META.authentic,
        label: "Signature valid",
        shortLabel: "Valid",
        description: "The QR payload verifies against a trusted issuer public key.",
      };
    case "invalid":
      return {
        ...UNIFIED_STATUS_META.tampered,
        label: "Signature invalid",
        shortLabel: "Invalid",
        description:
          "The signature does not verify. The signed payload must not be trusted.",
      };
    case "unknown_key":
      return {
        ...UNIFIED_STATUS_META.needs_review,
        label: "Unknown issuer key",
        shortLabel: "Unknown key",
        description:
          "The envelope references a key_id that is not in the trusted public-key registry.",
      };
    case "not_checked":
      return {
        ...UNIFIED_STATUS_META.unverifiable,
        label: "Signature not checked",
        shortLabel: "Not checked",
        description:
          "Cryptographic verification was skipped, usually because no QR payload was decoded.",
      };
    default:
      return {
        label: "Signature status unknown",
        shortLabel: "Unknown",
        tone: "neutral",
        icon: HelpCircle,
        description: "The backend returned an unrecognized signature status.",
      };
  }
}

export function qrStatusMeta(status: QrStatus): StatusMeta {
  switch (status) {
    case "decoded":
      return {
        ...UNIFIED_STATUS_META.authentic,
        label: "QR decoded",
        shortLabel: "Decoded",
        description: "A signed QR envelope was located and decoded.",
      };
    case "missing":
      return {
        ...UNIFIED_STATUS_META.unverifiable,
        label: "QR missing",
        shortLabel: "Missing",
        description: "No QR code was located in the uploaded document.",
      };
    case "unreadable":
      return {
        ...UNIFIED_STATUS_META.unverifiable,
        label: "QR unreadable",
        shortLabel: "Unreadable",
        description:
          "A QR-like region was found but could not be decoded reliably.",
      };
    case "malformed_payload":
      return {
        ...UNIFIED_STATUS_META.tampered,
        label: "Malformed QR payload",
        shortLabel: "Malformed",
        description:
          "The QR code decoded, but its envelope did not match the expected structure.",
      };
    default:
      return {
        label: "QR status unknown",
        shortLabel: "Unknown",
        tone: "neutral",
        icon: HelpCircle,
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
