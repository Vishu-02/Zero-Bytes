import { Braces, ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { CopyButton } from "@/components/ui/copy-button";
import type { VerifyDocumentResponse } from "@/lib/contracts";

export function RawResponseCard({
  result,
}: {
  result: VerifyDocumentResponse;
}) {
  const safeForDisplay: VerifyDocumentResponse = {
    ...result,
    annotated_preview: result.annotated_preview
      ? {
          ...result.annotated_preview,
          image_base64: `[base64 omitted — ${(result.annotated_preview.image_base64?.length ?? 0).toLocaleString("en-US")} characters]`,
        }
      : (result.annotated_preview ?? null),
  };

  const json = JSON.stringify(safeForDisplay, null, 2);

  return (
    <details className="group rounded-2xl border border-border bg-surface/90 shadow-[0_1px_0_rgba(255,255,255,0.03)_inset]">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="h-4 w-4 text-muted-2 transition-transform group-open:rotate-90"
          aria-hidden="true"
        />
        <Braces className="h-4 w-4 text-primary/80" aria-hidden="true" />
        <span className="text-sm font-medium text-foreground">
          Raw API response
        </span>
        <Badge variant="neutral" className="ml-auto">
          Debug
        </Badge>
      </summary>
      <div className="border-t border-border p-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <p className="text-[11px] leading-relaxed text-muted-2">
            Annotated image bytes are omitted here to keep the view readable.
            This is the response exactly as returned by the backend otherwise.
          </p>
          <CopyButton
            value={json}
            label="Copy raw API response"
            className="h-7 w-7 shrink-0"
          />
        </div>
        <pre className="max-h-96 overflow-auto rounded-xl border border-border bg-background/70 p-4 font-mono text-[10px] leading-relaxed text-muted">
          {json}
        </pre>
      </div>
    </details>
  );
}
