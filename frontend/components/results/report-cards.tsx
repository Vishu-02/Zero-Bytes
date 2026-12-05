import {
  CircleCheck,
  FileSearch,
  Info,
  ListChecks,
  ScanEye,
} from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type {
  AnnotatedPreview,
  ForensicReport,
  VisualAnomaly,
} from "@/lib/contracts";
import { formatFieldLabel, humanizeToken, toDataUrl } from "@/lib/utils";

export function PreviewCard({
  preview,
  fileName,
}: {
  preview?: AnnotatedPreview | null;
  fileName: string | null;
}) {
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Annotated document preview"
        description="Suspicious regions highlighted by the backend forensic pipeline."
        action={
          preview ? (
            <Badge variant="brand">
              {preview.width} × {preview.height}
            </Badge>
          ) : null
        }
      />
      <CardContent>
        {preview?.image_base64 ? (
          <div className="overflow-hidden rounded-xl border border-border bg-slate-100">
            {/* eslint-disable-next-line @next/next/no-img-element -- backend returns a base64 data URL, not an optimizable remote asset */}
            <img
              src={toDataUrl(preview.mime_type || "image/png", preview.image_base64)}
              alt={`Uploaded certificate${fileName ? ` (${fileName})` : ""} with backend-highlighted suspicious regions`}
              className="h-auto w-full"
              width={preview.width || undefined}
              height={preview.height || undefined}
            />
          </div>
        ) : (
          <EmptyState
            icon={FileSearch}
            title="No annotated preview returned"
            description="The backend may omit this image when no regions required highlighting, or when the document could not be rendered. The textual findings below are unaffected."
            className="border-border/70 bg-surface-2/30 py-10"
          />
        )}
        {preview ? (
          <p className="mt-3 text-[10px] text-muted-2">
            Preview encoding:{" "}
            <span className="font-mono">{preview.mime_type || "unknown"}</span>.
            Highlight coordinates are normalized to the rendered page.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function ForensicReportCard({
  report,
}: {
  report?: ForensicReport | null;
}) {
  const checksPerformed = Array.isArray(report?.checks_performed)
    ? report.checks_performed.filter(
        (check): check is string => typeof check === "string" && check.length > 0,
      )
    : [];

  return (
    <Card>
      <CardHeader
        title="Forensic summary"
        description="Human-readable explanation compiled by the backend."
        action={<Badge variant="brand">Backend report</Badge>}
      />
      <CardContent className="space-y-4">
        <div className="rounded-xl border border-border bg-surface-2/50 p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-2">
            Verdict
          </p>
          <p className="mt-1.5 text-sm font-semibold text-foreground">
            {report?.verdict_label || "No verdict label returned"}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {report?.summary || "No forensic summary was returned."}
          </p>
        </div>

        <div>
          <div className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-2">
              Checks performed
            </h3>
          </div>
          {checksPerformed.length > 0 ? (
            <ul className="mt-2.5 flex flex-wrap gap-1.5">
              {checksPerformed.map((check, index) => (
                <li key={`${check}-${index}`}>
                  <Badge variant="neutral" className="py-1 font-mono">
                    <CircleCheck
                      className="h-3 w-3 text-primary/80"
                      aria-hidden="true"
                    />
                    {check}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-muted-2">
              Checks unavailable — no check list was returned by the backend.
            </p>
          )}
        </div>

        <Alert variant="warning" title="Interpretation guidance">
          {report?.disclaimer ||
            "OCR and visual anomaly findings are indicators for human review, not standalone proof of forgery."}
        </Alert>
      </CardContent>
    </Card>
  );
}

export function VisualAnomaliesCard({
  anomalies,
}: {
  anomalies?: VisualAnomaly[] | null;
}) {
  const safeAnomalies = Array.isArray(anomalies) ? anomalies : [];

  return (
    <Card>
      <CardHeader
        title="Visual anomalies"
        description="Image and layout heuristics that may warrant human review."
        action={
          <Badge variant={safeAnomalies.length > 0 ? "warning" : "success"}>
            {safeAnomalies.length}
          </Badge>
        }
      />
      <CardContent>
        {safeAnomalies.length === 0 ? (
          <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-2/40 p-4">
            <ScanEye
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
            <p className="text-sm leading-relaxed text-muted">
              No visual anomalies were reported. This does not replace human
              review of the original document.
            </p>
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {safeAnomalies.map((anomaly, index) => (
              <li
                key={`${anomaly.code ?? "anomaly"}-${index}`}
                className="rounded-xl border border-amber-200 bg-amber-50 p-3.5"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="warning">
                    {humanizeToken(anomaly.severity || "review")}
                  </Badge>
                  {anomaly.code ? (
                    <Badge variant="neutral" className="font-mono">
                      {anomaly.code}
                    </Badge>
                  ) : null}
                  {anomaly.field ? (
                    <Badge variant="neutral">
                      {formatFieldLabel(anomaly.field)}
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-muted">
                  {anomaly.description}
                </p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function IntegrationNote() {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface/60 p-4 text-[11px] leading-relaxed text-muted-2">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary/80" aria-hidden="true" />
      <p>
        This report renders the response from{" "}
        <code className="font-mono text-foreground">
          POST /api/v1/documents/verify
        </code>{" "}
        without recomputing any cryptographic or OCR result in the browser.
        Results are held for this session only because the proposed contract has
        no retrieval endpoint.
      </p>
    </div>
  );
}
