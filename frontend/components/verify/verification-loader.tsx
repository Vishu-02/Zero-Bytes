"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";

import { StatusDot } from "@/components/ui/badge";

const checks = [
  "QR detection & decoding",
  "Ed25519 signature verification",
  "PDF / OCR text extraction",
  "Forensic field comparison",
];

export function VerificationLoader({ elapsedSeconds }: { elapsedSeconds: number }) {
  return (
    <div
      className="rounded-xl border border-primary/20 bg-primary/[0.04] p-4"
      aria-live="polite"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">
            Analyzing document…
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted-2">
            The backend is running the verification pipeline. OCR can take up to
            60 seconds for larger documents.
          </p>
        </div>
        <span className="ml-auto shrink-0 font-mono text-[11px] tabular-nums text-muted-2">
          {elapsedSeconds}s
        </span>
      </div>

      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {checks.map((check) => (
          <li
            key={check}
            className="flex items-center gap-2 rounded-lg border border-border/70 bg-background/30 px-2.5 py-2 text-[11px] text-muted"
          >
            <StatusDot tone="info" pulse />
            {check}
          </li>
        ))}
      </ul>

      <div
        className="shimmer-surface mt-4 h-1.5 w-full overflow-hidden rounded-full bg-surface-3"
        aria-hidden="true"
      />
      <p className="sr-only">
        Verification is in progress. The final status is shown only when the
        backend responds.
      </p>
    </div>
  );
}
