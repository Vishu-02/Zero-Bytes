"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  FileSignature,
  ShieldCheck,
} from "lucide-react";

import { CertificateCanvas } from "@/components/templates/certificate-canvas";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Card, CardContent } from "@/components/ui/card";
import {
  getTemplateMeta,
  type CertificatePreviewData,
  type CertificateTemplateId,
} from "@/lib/certificate-templates";
import type { IssueCertificateResponse } from "@/lib/contracts";
import { downloadBase64File } from "@/lib/download";
import { formatDate } from "@/lib/utils";

export function IssuanceResult({
  result,
  templateId = "classic-academic",
}: {
  result: IssueCertificateResponse;
  templateId?: CertificateTemplateId;
}) {
  const [downloadError, setDownloadError] = React.useState<string | null>(null);
  const templateMeta = getTemplateMeta(templateId);

  const previewData: CertificatePreviewData = {
    institutionName: result.canonical_payload.institution_name,
    certificateTitle:
      templateId === "event-participation"
        ? "Certificate of Participation"
        : templateId === "premium-achievement"
          ? "Certificate of Excellence"
          : "Certificate of Academic Achievement",
    studentName: result.canonical_payload.recipient_name,
    courseOrEventName:
      result.canonical_payload.program_name ||
      result.canonical_payload.degree_or_credential,
    gradeOrAchievement: result.canonical_payload.grade_or_score,
    issueDate: result.canonical_payload.issue_date,
    documentId: result.certificate_id,
    signatoryName: "Authorized Signatory",
    signatoryDesignation: "Office of the Registrar",
    qrImageBase64: result.qr_image_base64 ?? null,
    isBackendIssued: Boolean(result.qr_image_base64),
  };

  function handleDownload() {
    setDownloadError(null);
    try {
      downloadBase64File(
        result.pdf_base64,
        result.pdf_filename || `${result.certificate_id}.pdf`,
        result.pdf_mime_type || "application/pdf",
      );
    } catch {
      setDownloadError(
        "The PDF could not be downloaded. The API returned an invalid base64 payload.",
      );
    }
  }

  return (
    <div aria-live="polite" className="animate-fade-up">
      <Card
        id="issuance-result"
        className="scroll-mt-24 overflow-hidden border-emerald-200"
      >
        <div className="border-b border-emerald-200 bg-emerald-50 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-foreground">
                    Certificate issued
                  </h2>
                  <Badge variant="success">API 201</Badge>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  The backend returned a signed certificate payload and a
                  downloadable PDF artifact.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-border bg-surface/70 px-2.5 py-1.5">
              <span className="whitespace-nowrap font-mono text-[11px] text-foreground">
                {result.certificate_id}
              </span>
              <CopyButton
                value={result.certificate_id}
                label="Copy certificate ID"
                className="h-7 w-7"
              />
            </div>
          </div>
        </div>

        <CardContent className="space-y-6 pt-5">
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Detail label="Certificate ID" value={result.certificate_id} mono />
            <Detail label="Key ID" value={result.key_id} mono />
            <Detail label="Algorithm" value={result.algorithm} />
            <Detail label="PDF filename" value={result.pdf_filename} mono />
          </dl>

          <div className="rounded-xl border border-border bg-surface-2/50 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileSignature
                  className="h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                <p className="text-xs font-medium text-foreground">
                  Ed25519 signature
                </p>
              </div>
              <CopyButton
                value={result.signature}
                label="Copy signature"
                className="h-7 w-7"
              />
            </div>
            <p className="mt-2 break-all font-mono text-[11px] leading-relaxed text-muted">
              {result.signature || "No signature returned"}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-2">
              Canonical payload
            </h3>
            <dl className="mt-3 grid gap-x-5 gap-y-3 sm:grid-cols-2">
              <Detail
                label="Recipient"
                value={result.canonical_payload.recipient_name}
              />
              <Detail
                label="Registration number"
                value={result.canonical_payload.student_id}
                mono
              />
              <Detail
                label="Institution"
                value={result.canonical_payload.institution_name}
              />
              <Detail
                label="Program"
                value={result.canonical_payload.program_name}
              />
              <Detail
                label="Credential"
                value={result.canonical_payload.degree_or_credential}
              />
              <Detail
                label="Grade / result"
                value={result.canonical_payload.grade_or_score}
              />
              <Detail
                label="Issue date"
                value={formatDate(result.canonical_payload.issue_date)}
              />
              <Detail
                label="Issuer ID"
                value={result.canonical_payload.issuer_id}
                mono
              />
            </dl>
          </div>

          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-2">
                Template preview ({templateMeta.name})
              </h3>
              <Badge variant="neutral">Visual preview · Backend PDF attached</Badge>
            </div>
            <div className="rounded-xl border border-border bg-slate-100/80 p-3 sm:p-4">
              <CertificateCanvas templateId={templateId} data={previewData} />
            </div>
          </div>

          {downloadError ? (
            <Alert variant="error" title="Download failed">
              {downloadError}
            </Alert>
          ) : null}

          <div className="flex flex-col gap-2 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="inline-flex items-start gap-2 text-[11px] leading-relaxed text-muted-2">
              <ShieldCheck
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary/80"
                aria-hidden="true"
              />
              Private keys never reach the browser. Verification is performed by
              the backend.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={handleDownload} size="md">
                <Download className="h-4 w-4" aria-hidden="true" />
                Download PDF
              </Button>
              <Link
                href="/console/verify"
                className={buttonVariants({ variant: "secondary", size: "md" })}
              >
                Verify this certificate
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Detail({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-2">
        {label}
      </dt>
      <dd
        className={
          mono
            ? "mt-1 break-all font-mono text-[11px] leading-relaxed text-foreground"
            : "mt-1 break-words text-xs leading-relaxed text-foreground"
        }
      >
        {value || "—"}
      </dd>
    </div>
  );
}
