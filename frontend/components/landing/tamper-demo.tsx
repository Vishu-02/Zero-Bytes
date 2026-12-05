"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  MousePointerClick,
  Pencil,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

import { PseudoQR } from "@/components/landing/pseudo-qr";
import { Section } from "@/components/landing/section";
import { a11y, tamperDemo } from "@/content/landing";
import { cn } from "@/lib/utils";

type DemoField = {
  key: string;
  label: string;
  value: string;
  mono?: boolean;
};

const certificate = tamperDemo.certificate;

function fieldsForGrade(grade: string): DemoField[] {
  return [
    ...certificate.fields,
    { key: "grade", label: certificate.gradeLabel, value: grade },
  ].sort((left, right) => left.key.localeCompare(right.key));
}

function canonicalPayload(fields: DemoField[]): string {
  return JSON.stringify(
    Object.fromEntries(fields.map((field) => [field.key, field.value])),
  );
}

async function sha256Hex(value: string): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Web Crypto is not available");
  }

  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function StatusIcon({ tampered }: { tampered: boolean }) {
  return tampered ? (
    <ShieldAlert className="h-5 w-5" aria-hidden="true" />
  ) : (
    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
  );
}

export function TamperDemo() {
  const [grade, setGrade] = React.useState<string>(
    certificate.originalGrade,
  );
  const [expectedHash, setExpectedHash] = React.useState<string | null>(null);
  const [foundHash, setFoundHash] = React.useState<string | null>(null);
  const [hashUnavailable, setHashUnavailable] = React.useState(false);

  const tampered = grade !== certificate.originalGrade;
  const fields = fieldsForGrade(grade);

  React.useEffect(() => {
    let active = true;

    const run = async () => {
      try {
        const [expected, found] = await Promise.all([
          sha256Hex(canonicalPayload(fieldsForGrade(certificate.originalGrade))),
          sha256Hex(canonicalPayload(fieldsForGrade(grade))),
        ]);
        if (!active) return;
        setExpectedHash(expected);
        setFoundHash(found);
        setHashUnavailable(false);
      } catch {
        if (!active) return;
        setHashUnavailable(true);
      }
    };

    void run();
    return () => {
      active = false;
    };
  }, [grade]);

  const hashMismatch =
    expectedHash !== null && foundHash !== null && expectedHash !== foundHash;
  const showTampered = tampered || hashMismatch;

  return (
    <Section
      id="demo"
      eyebrow={tamperDemo.eyebrow}
      title={tamperDemo.title}
      description={tamperDemo.description}
      className="bg-[var(--lp-bg)]"
    >
      <div className="mt-12 grid items-start gap-8 lg:mt-14 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10">
        <div data-reveal>
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-dashed border-[var(--lp-accent)]/45 bg-[var(--lp-accent-soft)] px-3.5 py-2.5 text-[12px] font-medium leading-5 text-[var(--lp-accent)]">
            <MousePointerClick className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {tamperDemo.editHint}
          </div>

          <div
            aria-label={a11y.demoCertificate}
            className="relative rounded-2xl border border-slate-900/10 bg-[#fbfaf6] p-5 text-slate-900 shadow-[0_30px_80px_-45px_rgba(15,23,42,0.55)] sm:p-6"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-900/10 pb-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-teal-800/20 bg-teal-800/[0.06] font-mono text-[11px] font-semibold text-teal-900">
                  NU
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-800">
                    {certificate.institution}
                  </p>
                  <p className="text-[9px] font-medium uppercase tracking-[0.14em] text-slate-500">
                    Office of the Registrar
                  </p>
                </div>
              </div>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 font-mono text-[8px] font-semibold uppercase tracking-[0.12em]",
                  showTampered
                    ? "border-rose-300 bg-rose-50 text-rose-700"
                    : "border-emerald-300 bg-emerald-50 text-emerald-700",
                )}
              >
                {showTampered ? (
                  <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                )}
                {showTampered ? "Mismatch" : "Verified"}
              </span>
            </div>

            <div className="pt-5">
              <p className="text-center text-[9px] font-semibold uppercase tracking-[0.24em] text-slate-500">
                {certificate.documentType}
              </p>
              <p className="mt-3 text-center text-[11px] text-slate-500">
                {certificate.certifiedLine}
              </p>
              <p className="mt-1.5 text-center text-[26px] font-semibold leading-tight tracking-[-0.03em] text-slate-950">
                {certificate.recipient}
              </p>
              <p className="mt-2 text-center text-[12px] leading-5 text-slate-600">
                has completed{" "}
                <span className="font-medium text-slate-900">
                  {certificate.program}
                </span>
              </p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 rounded-lg border border-slate-900/10 bg-white/70 px-3 py-3">
              <div>
                <p className="text-[8px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  {certificate.issueDateLabel}
                </p>
                <p className="mt-1 text-[10px] font-semibold text-slate-900">
                  {certificate.issueDate}
                </p>
              </div>
              <div className="border-l border-slate-900/10 pl-3">
                <p className="text-[8px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  {certificate.credentialLabel}
                </p>
                <p className="mt-1 truncate font-mono text-[9px] font-medium text-slate-700">
                  {certificate.credentialId}
                </p>
              </div>
            </div>

            <div
              className={cn(
                "mt-3 rounded-lg border p-3 transition-colors",
                showTampered
                  ? "border-rose-300/80 bg-rose-50/80"
                  : "border-dashed border-teal-700/35 bg-teal-50/60",
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="demo-grade"
                  className="inline-flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-600"
                >
                  <Pencil className="h-3 w-3" aria-hidden="true" />
                  {certificate.gradeLabel}
                  <span className="rounded-full border border-slate-900/10 bg-white px-1.5 py-0.5 text-[8px] font-medium normal-case tracking-normal text-slate-500">
                    editable
                  </span>
                </label>
                <select
                  id="demo-grade"
                  value={grade}
                  onChange={(event) => setGrade(event.target.value)}
                  aria-describedby="demo-grade-help"
                  className={cn(
                    "h-9 min-w-[104px] rounded-md border bg-white px-2.5 text-sm font-semibold text-slate-950 shadow-sm transition-colors",
                    showTampered
                      ? "border-rose-400"
                      : "border-teal-700/25 hover:border-teal-700/50",
                  )}
                >
                  {certificate.gradeOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <p
                id="demo-grade-help"
                className="mt-2 text-[10px] leading-4 text-slate-500"
              >
                {showTampered
                  ? "The signed manifest still expects the original grade."
                  : "Change this value to see the seal fail."}
              </p>
            </div>

            <div className="mt-5 flex items-end justify-between gap-4 border-t border-slate-900/10 pt-4">
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "relative rounded-full border-2 p-1.5 transition-colors",
                    showTampered
                      ? "seal-tampered border-rose-500 bg-rose-50"
                      : "border-emerald-500 bg-emerald-50",
                  )}
                >
                  <div
                    className={cn(
                      "h-16 w-16 rounded-full bg-white p-1",
                      showTampered ? "text-rose-900" : "text-slate-900",
                    )}
                  >
                    <PseudoQR
                      seed={`demo-${certificate.credentialId}-${certificate.originalGrade}`}
                      title="Decorative QR seal"
                    />
                  </div>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#fbfaf6] text-white",
                      showTampered ? "bg-rose-600" : "bg-emerald-600",
                    )}
                  >
                    {showTampered ? (
                      <AlertTriangle className="h-3 w-3" strokeWidth={3} />
                    ) : (
                      <Check className="h-3 w-3" strokeWidth={3} />
                    )}
                  </span>
                </div>
                <div>
                  <p
                    className={cn(
                      "text-[10px] font-semibold uppercase tracking-[0.14em]",
                      showTampered ? "text-rose-700" : "text-emerald-700",
                    )}
                  >
                    {showTampered ? "Seal broken" : "Seal valid"}
                  </p>
                  <p className="mt-1 text-[9px] text-slate-500">
                    {showTampered
                      ? "Visible field changed"
                      : "Scan to verify authenticity"}
                  </p>
                  <p className="mt-1 font-mono text-[8px] text-slate-600">
                    Ed25519 · SHA-256
                  </p>
                </div>
              </div>

              <div className="text-right">
                <div className="ml-auto w-16 border-t border-slate-400/70 pt-1 text-right font-[cursive] text-[13px] leading-none text-slate-700">
                  A. Mensah
                </div>
                <p className="mt-1 text-[8px] uppercase tracking-[0.12em] text-slate-500">
                  Registrar
                </p>
              </div>
            </div>
          </div>
        </div>

        <div data-reveal style={{ "--reveal-delay": "110ms" } as React.CSSProperties}>
          <div className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-5 shadow-[var(--lp-card-shadow)] sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--lp-muted)]">
                {tamperDemo.resultLabel}
              </p>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                  showTampered
                    ? "border-[var(--lp-danger-border)] bg-[var(--lp-danger-soft)] text-[var(--lp-danger)]"
                    : "border-[var(--lp-success-border)] bg-[var(--lp-success-soft)] text-[var(--lp-success)]",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    showTampered ? "bg-[var(--lp-danger)]" : "bg-[var(--lp-success)]",
                  )}
                />
                {showTampered ? "Fail" : "Pass"}
              </span>
            </div>

            <div
              role="status"
              aria-live="polite"
              className={cn(
                "mt-4 rounded-xl border p-4",
                showTampered
                  ? "border-[var(--lp-danger-border)] bg-[var(--lp-danger-soft)]"
                  : "border-[var(--lp-success-border)] bg-[var(--lp-success-soft)]",
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    "mt-0.5 shrink-0",
                    showTampered ? "text-[var(--lp-danger)]" : "text-[var(--lp-success)]",
                  )}
                >
                  <StatusIcon tampered={showTampered} />
                </span>
                <div>
                  <p
                    className={cn(
                      "text-sm font-semibold",
                      showTampered ? "text-[var(--lp-danger)]" : "text-[var(--lp-success)]",
                    )}
                  >
                    {showTampered ? tamperDemo.tampered.title : tamperDemo.authentic.title}
                  </p>
                  <p className="mt-1 text-[12px] leading-5 text-[var(--lp-ink-2)]">
                    {showTampered ? tamperDemo.tampered.detail : tamperDemo.authentic.detail}
                  </p>
                </div>
              </div>
            </div>

            <dl className="mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--lp-muted)]">
                    {tamperDemo.expectedLabel}
                  </dt>
                  <span className="font-mono text-[9px] text-[var(--lp-muted)]">
                    signed
                  </span>
                </div>
                <dd className="mt-1.5 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-2)] px-3 py-2 font-mono text-[10px] leading-5 text-[var(--lp-ink-2)]">
                  {hashUnavailable
                    ? tamperDemo.hashUnavailable
                    : (expectedHash ?? tamperDemo.hashPending)}
                </dd>
              </div>

              <div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--lp-muted)]">
                    {tamperDemo.foundLabel}
                  </dt>
                  <span
                    className={cn(
                      "font-mono text-[9px] font-semibold",
                      showTampered
                        ? "text-[var(--lp-danger)]"
                        : "text-[var(--lp-success)]",
                    )}
                  >
                    {showTampered ? "mismatch" : "match"}
                  </span>
                </div>
                <dd
                  className={cn(
                    "mt-1.5 rounded-lg border px-3 py-2 font-mono text-[10px] leading-5",
                    showTampered
                      ? "border-[var(--lp-danger-border)] bg-[var(--lp-danger-soft)] text-[var(--lp-danger)]"
                      : "border-[var(--lp-success-border)] bg-[var(--lp-success-soft)] text-[var(--lp-ink-2)]",
                  )}
                >
                  {hashUnavailable
                    ? tamperDemo.hashUnavailable
                    : (foundHash ?? tamperDemo.hashPending)}
                </dd>
              </div>
            </dl>

            <div className="mt-5 rounded-xl border border-[var(--lp-border)]">
              <div className="flex items-center justify-between gap-3 border-b border-[var(--lp-border)] px-3.5 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--lp-muted)]">
                  {tamperDemo.manifestLabel}
                </p>
                <span className="font-mono text-[9px] text-[var(--lp-muted)]">
                  {fields.length} fields
                </span>
              </div>
              <ul className="divide-y divide-[var(--lp-border)]">
                {fields.map((field) => {
                  const changed =
                    field.key === "grade" && field.value !== certificate.originalGrade;
                  return (
                    <li
                      key={field.key}
                      className={cn(
                        "flex items-center justify-between gap-4 px-3.5 py-2",
                        changed && "bg-[var(--lp-danger-soft)]",
                      )}
                    >
                      <span className="text-[11px] text-[var(--lp-muted)]">
                        {field.label}
                      </span>
                      <span
                        className={cn(
                          "truncate text-right font-mono text-[10px]",
                          changed
                            ? "font-semibold text-[var(--lp-danger)]"
                            : "text-[var(--lp-ink-2)]",
                        )}
                      >
                        {field.value}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <p className="mt-4 text-[11px] leading-5 text-[var(--lp-muted)]">
              {showTampered ? tamperDemo.tamperedHint : tamperDemo.authenticHint}
            </p>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setGrade(certificate.originalGrade)}
                disabled={!tampered}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[var(--lp-border-strong)] bg-[var(--lp-surface)] px-3.5 text-[12px] font-medium text-[var(--lp-ink)] transition-colors hover:bg-[var(--lp-surface-2)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {tamperDemo.reset}
              </button>
              <p className="text-[10px] text-[var(--lp-muted)]">
                {tamperDemo.manifestHint}
              </p>
            </div>
          </div>

          <p className="mt-3 px-1 text-[10px] leading-5 text-[var(--lp-muted)]">
            {tamperDemo.conservativeNote}
          </p>
        </div>
      </div>
    </Section>
  );
}
