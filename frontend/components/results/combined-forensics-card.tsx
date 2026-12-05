import { ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { CombinedForensicsSummary } from "@/lib/contracts";

function riskTone(level: string): "success" | "warning" | "danger" | "neutral" {
  if (level === "LOW") return "success";
  if (level === "MEDIUM") return "warning";
  if (level === "HIGH" || level === "CRITICAL") return "danger";
  return "neutral";
}

export function CombinedForensicsCard({
  combined,
}: {
  combined?: CombinedForensicsSummary | null;
}) {
  if (!combined) return null;

  return (
    <Card>
      <CardHeader
        title="Combined forensic risk assessment"
        description={`Report ${combined.report_id} — ${combined.analysis_status}`}
        action={
          <Badge variant={riskTone(combined.risk_assessment.risk_classification)}>
            <ShieldAlert className="h-3 w-3" aria-hidden="true" />
            {combined.risk_assessment.risk_classification} ({combined.risk_assessment.risk_score}/100)
          </Badge>
        }
      />
      <CardContent className="space-y-4">
        <p className="text-sm text-foreground">{combined.risk_assessment.explanation}</p>

        {combined.findings.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-2">
              Unified findings ({combined.findings.length})
            </p>
            <ul className="space-y-2">
              {combined.findings.slice(0, 12).map((finding) => (
                <li
                  key={finding.finding_id}
                  className="rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-medium text-foreground">
                      {finding.finding_id} · {finding.category}
                    </span>
                    <span className="text-muted-2">
                      {finding.source_module} · {finding.severity}
                    </span>
                  </div>
                  <p className="mt-1 text-muted-1">{finding.description}</p>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-xs text-muted-2">
            No cross-module anomalies detected against the trusted reference certificate.
          </p>
        )}

        {combined.limitations.length > 0 ? (
          <div className="rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs text-muted-2">
            <p className="font-medium text-foreground">Limitations</p>
            <ul className="mt-1 list-disc pl-4">
              {combined.limitations.map((lim) => (
                <li key={lim}>{lim}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
