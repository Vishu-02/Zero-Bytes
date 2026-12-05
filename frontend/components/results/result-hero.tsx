import type { LucideIcon } from "lucide-react";
import {
  Eye,
  FileCheck2,
  HelpCircle,
  KeyRound,
  QrCode,
  ScanText,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";

import { Badge, StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import type {
  FieldComparison,
  OverallStatus,
  SignatureCheck,
  VerifyDocumentResponse,
} from "@/lib/contracts";
import { statusToneVisuals } from "@/lib/status-visuals";
import {
  overallStatusMeta,
  qrStatusMeta,
  signatureStatusMeta,
  type StatusTone,
} from "@/lib/status";
import type { StoredVerification } from "@/lib/verification-store";
import {
  cn,
  formatDateTime,
  formatFieldLabel,
  humanizeToken,
} from "@/lib/utils";

const OVERALL_STATUS_ICONS: Record<OverallStatus, LucideIcon> = {
  verified: ShieldCheck,
  discrepancy_detected: ShieldAlert,
  signature_invalid: ShieldAlert,
  qr_unreadable: HelpCircle,
  visual_anomaly_review: Eye,
};

export function ResultHero({ stored }: { stored: StoredVerification }) {
  const { result, fileName, savedAt } = stored;
  const meta = overallStatusMeta(result.overall_status);
  const visuals = statusToneVisuals[meta.tone];
  const Icon = OVERALL_STATUS_ICONS[result.overall_status] ?? ShieldAlert;

  return (
    <Card
      className={cn(
        "relative animate-fade-up overflow-hidden scroll-mt-24",
        visuals.card,
      )}
      id="verification-result"
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b to-transparent",
          visuals.glow,
        )}
        aria-hidden="true"
      />
      <div className="relative flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-4">
          <span
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border",
              visuals.iconTile,
            )}
          >
            <Icon className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={meta.tone} icon={meta.icon}>
                {meta.reason ? `${meta.label} · ${meta.reason}` : meta.label}
              </StatusBadge>
              <Badge variant="neutral">Session result</Badge>
            </div>
            <h2 className="mt-2 text-balance text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              {result.forensic_report?.verdict_label || meta.label}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
              {meta.description}
            </p>
          </div>
        </div>

        <dl className="grid shrink-0 grid-cols-2 gap-x-6 gap-y-3 text-left lg:text-right">
          <div className="col-span-2">
            <dt className="text-[10px] uppercase tracking-[0.14em] text-muted-2">
              Verification ID
            </dt>
            <dd className="mt-1 flex items-center gap-1 font-mono text-[11px] text-foreground lg:justify-end">
              <span className="break-all">{result.verification_id}</span>
              <CopyButton
                value={result.verification_id}
                label="Copy verification ID"
                className="h-6 w-6 shrink-0"
              />
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-[0.14em] text-muted-2">
              Evaluated
            </dt>
            <dd className="mt-1 text-[11px] text-foreground">
              {formatDateTime(savedAt)}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-[0.14em] text-muted-2">
              File
            </dt>
            <dd
              className="mt-1 max-w-[190px] truncate text-[11px] text-foreground"
              title={fileName ?? "Not recorded"}
            >
              {fileName ?? "Not recorded"}
            </dd>
          </div>
        </dl>
      </div>
    </Card>
  );
}

export function SummaryCards({
  result,
  comparisons,
}: {
  result: VerifyDocumentResponse;
  comparisons: FieldComparison[];
}) {
  const safeComparisons = Array.isArray(comparisons) ? comparisons : [];
  const signatureStatus = result.signature_check?.status ?? "not_checked";
  const signatureValid = Boolean(result.signature_check?.signature_valid);
  const qrStatus = result.qr_check?.status ?? "unreadable";

  const signature = signatureStatusMeta(signatureStatus);
  const qr = qrStatusMeta(qrStatus);
  const overall = overallStatusMeta(result.overall_status);

  const matched = safeComparisons.filter((comparison) => comparison.match).length;
  const mismatched = safeComparisons.length - matched;

  const content =
    safeComparisons.length === 0
      ? {
          value: "No data",
          label: "Visible content not compared",
          description:
            "The API response did not include field comparisons for this document.",
          tone: "neutral" as StatusTone,
          icon: ScanText,
        }
      : mismatched === 0
        ? {
            value: `${matched}/${safeComparisons.length}`,
            label: "Visible fields match",
            description:
              "Extracted visible text agrees with every compared signed field.",
            tone: "success" as StatusTone,
            icon: ScanText,
          }
        : {
            value: `${matched}/${safeComparisons.length}`,
            label: `${mismatched} field mismatch${mismatched === 1 ? "" : "es"}`,
            description:
              "Visible text differs from the signed payload for at least one field.",
            tone: "danger" as StatusTone,
            icon: ScanText,
          };

  return (
    <section
      aria-label="Verification summary"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      <SummaryCard
        title="Overall verdict"
        value={overall.shortLabel}
        description={overall.description}
        tone={overall.tone}
        icon={OVERALL_STATUS_ICONS[result.overall_status] ?? ShieldAlert}
      />
      <SummaryCard
        title="Signature validity"
        value={signatureValid ? signature.shortLabel : signature.label}
        description={result.signature_check?.message || signature.description}
        tone={signature.tone}
        icon={KeyRound}
      />
      <SummaryCard
        title="Visible-content match"
        value={content.value}
        description={content.description}
        tone={content.tone}
        icon={content.icon}
        badge={content.label}
      />
      <SummaryCard
        title="QR code"
        value={qr.shortLabel}
        description={result.qr_check?.message || qr.description}
        tone={qr.tone}
        icon={QrCode}
      />
    </section>
  );
}

function SummaryCard({
  title,
  value,
  description,
  tone,
  icon: Icon,
  badge,
}: {
  title: string;
  value: string;
  description: string;
  tone: StatusTone;
  icon: LucideIcon;
  badge?: string;
}) {
  const visuals = statusToneVisuals[tone];

  return (
    <Card className={cn("flex flex-col p-5", visuals.card)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-2">
          {title}
        </p>
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
            visuals.iconTile,
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <p className={cn("mt-3 text-lg font-semibold tracking-tight", visuals.text)}>
        {value}
      </p>
      {badge ? (
        <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-muted-2">
          {badge}
        </p>
      ) : null}
      <p className="mt-2 line-clamp-3 text-[11px] leading-relaxed text-muted-2">
        {description}
      </p>
    </Card>
  );
}

export function SignatureDetails({
  signature,
}: {
  signature?: SignatureCheck | null;
}) {
  const status = signature?.status ?? "not_checked";
  const signatureValid = Boolean(signature?.signature_valid);
  const meta = signatureStatusMeta(status);

  return (
    <Card>
      <div className="flex items-start justify-between gap-3 p-5 pb-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Signature check
          </h2>
          <p className="mt-1 text-[11px] text-muted-2">
            Cryptographic result reported by the backend.
          </p>
        </div>
        <StatusBadge tone={meta.tone}>{meta.shortLabel}</StatusBadge>
      </div>
      <div className="space-y-3 p-5 pt-0">
        <p className="text-xs leading-relaxed text-muted">
          {signature?.message || meta.description}
        </p>
        <dl className="space-y-2.5">
          <DetailRow
            label="signature_valid"
            value={String(signatureValid)}
            mono
          />
          <DetailRow
            label="Status"
            value={humanizeToken(status)}
          />
          <DetailRow
            label="Key ID"
            value={signature?.key_id || "Not reported"}
            mono
            copyValue={signature?.key_id || undefined}
          />
          <DetailRow
            label="Algorithm"
            value={signature?.algorithm || "Not reported"}
            mono
          />
        </dl>
      </div>
    </Card>
  );
}

export function QrDetails({ result }: { result: VerifyDocumentResponse }) {
  const status = result.qr_check?.status ?? "unreadable";
  const meta = qrStatusMeta(status);
  const fieldComparisonsCount = Array.isArray(result.field_comparisons)
    ? result.field_comparisons.length
    : 0;

  return (
    <Card>
      <div className="flex items-start justify-between gap-3 p-5 pb-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">QR check</h2>
          <p className="mt-1 text-[11px] text-muted-2">
            Location and decoding outcome.
          </p>
        </div>
        <StatusBadge tone={meta.tone}>{meta.shortLabel}</StatusBadge>
      </div>
      <div className="space-y-3 p-5 pt-0">
        <p className="text-xs leading-relaxed text-muted">
          {result.qr_check?.message || meta.description}
        </p>
        <dl className="space-y-2.5">
          <DetailRow label="status" value={status} mono />
          <DetailRow
            label="Signed payload"
            value={result.signed_payload ? "Returned" : "Not returned"}
          />
          <DetailRow
            label="Fields compared"
            value={String(fieldComparisonsCount)}
          />
        </dl>
      </div>
    </Card>
  );
}

function DetailRow({
  label,
  value,
  mono = false,
  copyValue,
}: {
  label: string;
  value: string;
  mono?: boolean;
  copyValue?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-[10px] uppercase tracking-[0.12em] text-muted-2">
        {label}
      </dt>
      <dd className="flex min-w-0 items-center gap-1 text-right">
        <span
          className={cn(
            "break-all text-[11px] text-foreground",
            mono && "font-mono",
          )}
        >
          {value}
        </span>
        {copyValue ? (
          <CopyButton
            value={copyValue}
            label={`Copy ${label}`}
            className="h-6 w-6 shrink-0"
          />
        ) : null}
      </dd>
    </div>
  );
}

export function SuspiciousFieldsCard({
  comparisons,
  discrepancyFields,
}: {
  comparisons: FieldComparison[];
  discrepancyFields: string[];
}) {
  const fields = Array.from(
    new Set([
      ...comparisons.filter((comparison) => !comparison.match).map((c) => c.field),
      ...discrepancyFields,
    ]),
  );

  return (
    <Card>
      <div className="flex items-start justify-between gap-3 p-5 pb-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Suspicious fields
          </h2>
          <p className="mt-1 text-[11px] text-muted-2">
            Derived from mismatched comparisons and discrepancy records.
          </p>
        </div>
        <Badge variant={fields.length > 0 ? "warning" : "success"}>
          {fields.length}
        </Badge>
      </div>
      <div className="p-5 pt-0">
        {fields.length === 0 ? (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
            <FileCheck2
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
            <p className="text-[11px] leading-relaxed text-muted">
              No suspicious fields were reported in this response.
            </p>
          </div>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {fields.map((field) => (
              <li key={field}>
                <Badge variant="warning" className="py-1">
                  <TriangleAlert className="h-3 w-3" aria-hidden="true" />
                  {formatFieldLabel(field)}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

export function PayloadCard({ result }: { result: VerifyDocumentResponse }) {
  const payload = result.signed_payload;
  const signatureValid = Boolean(result.signature_check?.signature_valid);

  return (
    <Card>
      <div className="p-5 pb-3">
        <h2 className="text-sm font-semibold text-foreground">Signed payload</h2>
        <p className="mt-1 text-[11px] text-muted-2">
          Payload decoded from the QR envelope, if available.
        </p>
      </div>
      <div className="space-y-3 p-5 pt-0">
        {!payload ? (
          <p className="rounded-lg border border-border bg-surface-2/50 p-3 text-[11px] leading-relaxed text-muted">
            No signed payload was returned. Signature and content fields must be
            treated as unverified.
          </p>
        ) : (
          <>
            {!signatureValid ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[10px] leading-relaxed text-amber-800">
                Signature did not verify. These values are shown for reference,
                not trusted as authentic.
              </p>
            ) : null}
            <dl className="space-y-2">
              <PayloadRow label="Certificate ID" value={payload.certificate_id} mono />
              <PayloadRow label="Recipient" value={payload.recipient_name} />
              <PayloadRow label="Student ID" value={payload.student_id} mono />
              <PayloadRow label="Institution" value={payload.institution_name} />
              <PayloadRow label="Program" value={payload.program_name} />
              <PayloadRow
                label="Credential"
                value={payload.degree_or_credential}
              />
              <PayloadRow label="Grade" value={payload.grade_or_score} />
              <PayloadRow label="Issue date" value={payload.issue_date} mono />
              <PayloadRow label="Issuer" value={payload.issuer_id} mono />
              <PayloadRow label="Schema" value={payload.schema_version} mono />
            </dl>
          </>
        )}
      </div>
    </Card>
  );
}

function PayloadRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="grid grid-cols-[100px_minmax(0,1fr)] gap-2">
      <dt className="text-[10px] uppercase tracking-[0.1em] text-muted-2">
        {label}
      </dt>
      <dd
        className={cn(
          "break-words text-[11px] text-foreground",
          mono && "break-all font-mono",
        )}
      >
        {value || "—"}
      </dd>
    </div>
  );
}
