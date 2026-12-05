import { ScanText } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { FieldComparison } from "@/lib/contracts";
import { cn, formatFieldLabel, formatPercent } from "@/lib/utils";

export function FieldComparisonTable({
  comparisons,
}: {
  comparisons?: FieldComparison[] | null;
}) {
  const safeComparisons = Array.isArray(comparisons) ? comparisons : [];
  const matched = safeComparisons.filter((comparison) => comparison.match).length;
  const mismatched = safeComparisons.length - matched;

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Visible content comparison"
        description="Signed payload values compared against text extracted from the uploaded document. Scores are reported by the backend."
        action={
          safeComparisons.length === 0 ? (
            <Badge variant="neutral">No comparisons</Badge>
          ) : (
            <Badge variant={mismatched === 0 ? "success" : "danger"}>
              {matched}/{safeComparisons.length} match
            </Badge>
          )
        }
      />
      <CardContent className="p-0">
        {safeComparisons.length === 0 ? (
          <div className="border-t border-border px-5 py-8">
            <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-2/40 p-4">
              <ScanText
                className="mt-0.5 h-4 w-4 shrink-0 text-muted-2"
                aria-hidden="true"
              />
              <p className="text-sm leading-relaxed text-muted">
                No field-level comparison data was returned. This can happen when
                no QR payload or visible text could be extracted. The absence of
                comparisons is not a positive result.
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <caption className="sr-only">
                Field-by-field comparison between the signed payload and visible
                document text.
              </caption>
              <thead>
                <tr className="border-y border-border bg-surface-2/50 text-[10px] uppercase tracking-[0.14em] text-muted-2">
                  <th scope="col" className="px-5 py-2.5 font-medium">
                    Field
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Signed payload
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Visible text
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Result
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">
                    Similarity
                  </th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">
                    OCR conf.
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {safeComparisons.map((comparison, index) => (
                  <tr
                    key={`${comparison.field}-${index}`}
                    className={cn(
                      "transition-colors hover:bg-surface-2/40",
                      !comparison.match && "bg-rose-50/70",
                    )}
                  >
                    <th
                      scope="row"
                      className="relative px-5 py-3 text-left font-medium"
                    >
                      {!comparison.match ? (
                        <span
                          className="absolute left-0 top-0 h-full w-0.5 bg-rose-500"
                          aria-hidden="true"
                        />
                      ) : null}
                      <span className="block text-xs text-foreground">
                        {formatFieldLabel(comparison.field)}
                      </span>
                      <span className="mt-0.5 block font-mono text-[10px] text-muted-2">
                        {comparison.field}
                      </span>
                      {comparison.bounding_box ? (
                        <span className="mt-1 block text-[10px] text-muted-2">
                          page {comparison.bounding_box.page} · x{" "}
                          {formatPercent(comparison.bounding_box.x)} · y{" "}
                          {formatPercent(comparison.bounding_box.y)}
                        </span>
                      ) : null}
                    </th>
                    <td className="max-w-[220px] px-3 py-3 align-top">
                      <span className="break-words text-xs text-foreground">
                        {comparison.signed_value || "—"}
                      </span>
                    </td>
                    <td className="max-w-[220px] px-3 py-3 align-top">
                      <span
                        className={cn(
                          "break-words text-xs",
                          comparison.extracted_value
                            ? "text-foreground"
                            : "italic text-muted-2",
                        )}
                      >
                        {comparison.extracted_value || "Not found"}
                      </span>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <Badge
                        variant={comparison.match ? "success" : "danger"}
                      >
                        {comparison.match ? "Match" : "Mismatch"}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-right align-top font-mono text-[11px] tabular-nums text-muted">
                      {formatPercent(comparison.similarity)}
                    </td>
                    <td className="px-5 py-3 text-right align-top font-mono text-[11px] tabular-nums text-muted">
                      {formatPercent(comparison.ocr_confidence)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
