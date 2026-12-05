import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTime(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
  }).format(date);
}

export function formatPercent(value: number, fractionDigits = 0): string {
  if (!Number.isFinite(value)) return "—";
  const normalized = value > 1 ? value : value * 100;
  return `${normalized.toFixed(fractionDigits)}%`;
}

export function humanizeToken(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

const FIELD_LABELS: Record<string, string> = {
  recipient_name: "Student name",
  student_id: "Registration number",
  institution_name: "Institution",
  program_name: "Course / program",
  degree_or_credential: "Degree / credential",
  grade_or_score: "Grade / result",
  issue_date: "Issue date",
  certificate_id: "Certificate ID",
  issuer_id: "Issuer ID",
  key_id: "Key ID",
  schema_version: "Schema version",
};

/** Friendly display label for a contract field name. */
export function formatFieldLabel(field: string): string {
  return FIELD_LABELS[field] ?? humanizeToken(field);
}

export function truncateMiddle(value: string, maxLength = 28): string {
  if (value.length <= maxLength) return value;
  const side = Math.floor((maxLength - 1) / 2);
  return `${value.slice(0, side)}…${value.slice(-side)}`;
}

export function toDataUrl(mimeType: string, base64: string): string {
  if (base64.startsWith("data:")) return base64;
  return `data:${mimeType};base64,${base64}`;
}
