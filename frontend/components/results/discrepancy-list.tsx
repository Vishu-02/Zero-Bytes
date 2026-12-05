import { CircleCheck, MapPin, ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { Discrepancy } from "@/lib/contracts";
import { severityTone } from "@/lib/status";
import { cn, formatFieldLabel, humanizeToken } from "@/lib/utils";

export function DiscrepancyList({
  discrepancies,
}: {
  discrepancies?: Discrepancy[] | null;
}) {
  const safeDiscrepancies = Array.isArray(discrepancies) ? discrepancies : [];

  return (
    <Card>
      <CardHeader
        title="Discrepancies"
        description="Backend findings that explain why the document may require review."
        action={
          <Badge variant={safeDiscrepancies.length > 0 ? "danger" : "success"}>
            {safeDiscrepancies.length}
          </Badge>
        }
      />
      <CardContent>
        {safeDiscrepancies.length === 0 ? (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <CircleCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
            <p className="text-sm leading-relaxed text-muted">
              No discrepancies were reported by the verification pipeline.
            </p>
          </div>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {safeDiscrepancies.map((discrepancy, index) => {
              const tone = severityTone(discrepancy.severity);

              return (
                <li
                  key={`${discrepancy.code}-${index}`}
                  className={cn(
                    "rounded-xl border p-4",
                    tone === "danger"
                      ? "border-rose-200 bg-rose-50"
                      : tone === "warning"
                        ? "border-amber-200 bg-amber-50"
                        : "border-border bg-surface-2",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={tone}>
                      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                      {humanizeToken(discrepancy.severity || "review")}
                    </Badge>
                    <Badge variant="neutral" className="font-mono">
                      {discrepancy.code}
                    </Badge>
                    {discrepancy.field ? (
                      <Badge variant="warning">
                        {formatFieldLabel(discrepancy.field)}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-muted">
                    {discrepancy.description}
                  </p>
                  {discrepancy.bounding_box ? (
                    <p className="mt-2.5 inline-flex items-center gap-1.5 text-[10px] text-muted-2">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      page {discrepancy.bounding_box.page} · x{" "}
                      {discrepancy.bounding_box.x.toFixed(2)} · y{" "}
                      {discrepancy.bounding_box.y.toFixed(2)} ·{" "}
                      {discrepancy.bounding_box.width.toFixed(2)} ×{" "}
                      {discrepancy.bounding_box.height.toFixed(2)}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
