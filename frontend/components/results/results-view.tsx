"use client";

import * as React from "react";
import Link from "next/link";
import { FileSearch, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";

import { CombinedForensicsCard } from "@/components/results/combined-forensics-card";
import { DiscrepancyList } from "@/components/results/discrepancy-list";
import { FieldComparisonTable } from "@/components/results/field-comparison-table";
import { RawResponseCard } from "@/components/results/raw-response-card";
import {
  ForensicReportCard,
  IntegrationNote,
  PreviewCard,
  VisualAnomaliesCard,
} from "@/components/results/report-cards";
import { ResultSkeleton } from "@/components/results/result-skeleton";
import {
  PayloadCard,
  QrDetails,
  ResultHero,
  SignatureDetails,
  SummaryCards,
  SuspiciousFieldsCard,
} from "@/components/results/result-hero";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { overallStatusMeta } from "@/lib/status";
import {
  clearVerificationResult,
  loadVerificationResult,
  type StoredVerification,
} from "@/lib/verification-store";

type LoadState = "loading" | "empty" | "ready";

export function ResultsView() {
  const [loadState, setLoadState] = React.useState<LoadState>("loading");
  const [stored, setStored] = React.useState<StoredVerification | null>(null);

  React.useEffect(() => {
    // sessionStorage is browser-only, so load after mount and let the skeleton
    // cover the first render instead of hydrating with server-only emptiness.
    const timeout = window.setTimeout(() => {
      const loaded = loadVerificationResult();
      setStored(loaded);
      setLoadState(loaded ? "ready" : "empty");
    }, 0);

    return () => window.clearTimeout(timeout);
  }, []);

  function handleClear() {
    const confirmed = window.confirm(
      "Clear the last verification result from this browser session?",
    );
    if (!confirmed) return;
    clearVerificationResult();
    setStored(null);
    setLoadState("empty");
  }

  const meta = stored ? overallStatusMeta(stored.result.overall_status) : null;
  const comparisons = Array.isArray(stored?.result.field_comparisons)
    ? stored.result.field_comparisons
    : [];
  const discrepancies = Array.isArray(stored?.result.discrepancies)
    ? stored.result.discrepancies
    : [];
  const discrepancyFields = discrepancies
    .map((discrepancy) => discrepancy.field)
    .filter((field): field is string => Boolean(field));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Forensics"
        title="Verification results"
        description="Cryptographic validity, visible-content agreement, suspicious fields, and the backend forensic summary for the most recent verification in this session."
        meta={
          stored && meta ? (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-2">
              <Badge variant={meta.tone}>{meta.label}</Badge>
              <span className="font-mono">{stored.result.verification_id}</span>
            </div>
          ) : (
            <Badge variant="neutral">No result loaded</Badge>
          )
        }
        actions={
          <>
            {stored ? (
              <Button
                type="button"
                variant="ghost"
                size="md"
                onClick={handleClear}
                className="no-print"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Clear result
              </Button>
            ) : null}
            <Link
              href="/console/verify"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Verify a document
            </Link>
          </>
        }
      />

      {loadState === "loading" ? <ResultSkeleton /> : null}

      {loadState === "empty" ? (
        <div className="space-y-4">
          <EmptyState
            icon={FileSearch}
            title="No verification result in this session"
            description="Upload a certificate on the Verify Document page. This report is populated only when the backend returns a real verification response — no mock outcomes are displayed."
            action={
              <Link
                href="/console/verify"
                className={buttonVariants({ variant: "primary", size: "md" })}
              >
                Verify a document
              </Link>
            }
          />
          <Alert variant="info" title="Session-only results">
            The proposed API contract does not define a result-retrieval or
            history endpoint. The latest response is kept in module memory and
            sessionStorage so it survives navigation, but it is not an audit log.
          </Alert>
        </div>
      ) : null}

      {loadState === "ready" && stored ? (
        <div className="space-y-5">
          <ResultHero stored={stored} />

          <SummaryCards result={stored.result} comparisons={comparisons} />

          <ResultInterpretation stored={stored} />

          <div className="grid gap-5 xl:grid-cols-3">
            <div className="space-y-5 xl:col-span-2">
              <PreviewCard
                preview={stored.result.annotated_preview}
                fileName={stored.fileName}
              />
            </div>

            <div className="space-y-5">
              <SignatureDetails signature={stored.result.signature_check} />
              <QrDetails result={stored.result} />
              <SuspiciousFieldsCard
                comparisons={comparisons}
                discrepancyFields={discrepancyFields}
              />
              <PayloadCard result={stored.result} />
            </div>
          </div>

          <FieldComparisonTable comparisons={comparisons} />

          <DiscrepancyList discrepancies={discrepancies} />

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.55fr)]">
            <ForensicReportCard report={stored.result.forensic_report} />
            <VisualAnomaliesCard anomalies={stored.result.visual_anomalies} />
          </div>

          <CombinedForensicsCard combined={stored.result.combined_forensics} />

          <IntegrationNote />
          <RawResponseCard result={stored.result} />
        </div>
      ) : null}
    </div>
  );
}

function ResultInterpretation({ stored }: { stored: StoredVerification }) {
  const { result } = stored;

  if (result.overall_status === "signature_invalid") {
    return (
      <Alert variant="error" title="Do not trust the signed fields">
        The QR payload did not verify against a trusted issuer key. Visible
        content comparisons, if present, do not restore cryptographic trust.
      </Alert>
    );
  }

  if (result.overall_status === "discrepancy_detected") {
    return (
      <Alert
        variant="warning"
        title="Signed payload is authentic — visible content diverges"
        action={
          <Link
            href="/console/verify"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Verify another
          </Link>
        }
      >
        The signature check passed, but at least one signed field disagrees with
        the visible document, or a suspicious region was flagged. Review the
        highlighted fields and the forensic summary below.
      </Alert>
    );
  }

  if (result.overall_status === "qr_unreadable") {
    return (
      <Alert variant="warning" title="Cryptographic verification unavailable">
        No decodable QR payload was found. The document cannot be authenticated
        by DocuProof, but this alone does not prove tampering. A higher-resolution
        scan or the original PDF may be required.
      </Alert>
    );
  }

  if (result.overall_status === "visual_anomaly_review") {
    return (
      <Alert
        variant="warning"
        title="Visual review indicator"
        action={
          <Badge variant="warning">
            <ShieldAlert className="h-3 w-3" aria-hidden="true" />
            Human review
          </Badge>
        }
      >
        Image or layout heuristics flagged the document. These findings are
        indicators, not standalone proof of forgery.
      </Alert>
    );
  }

  return null;
}
