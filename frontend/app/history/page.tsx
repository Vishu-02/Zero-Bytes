import type { Metadata } from "next";
import Link from "next/link";
import { History, ScanSearch } from "lucide-react";

import { HistoryTable } from "@/components/history/history-table";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Verification history",
};

export default function VerificationHistoryPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Audit trail"
        title="Verification history"
        description="Review document verification outcomes, filter the ledger, and inspect record metadata. This view is populated with labelled demo records until a history endpoint is agreed."
        meta={
          <Badge variant="warning" className="w-fit">
            Demo records — history API pending
          </Badge>
        }
        actions={
          <Link
            href="/verify"
            className={buttonVariants({ variant: "primary", size: "md" })}
          >
            <ScanSearch className="h-4 w-4" aria-hidden="true" />
            Verify a document
          </Link>
        }
      />

      <Alert variant="warning" title="No persisted history endpoint yet">
        The proposed API contract does not define a verification-history or
        audit-log endpoint. The records below are illustrative and are not
        produced by the backend. Search and filters operate only on this demo
        dataset.
      </Alert>

      <HistoryTable />

      <Alert variant="info" title="Session results are separate">
        The latest real verification response is still held only in this browser
        session and can be opened from{" "}
        <Link
          href="/verify/results"
          className="font-medium text-sky-800 underline underline-offset-2 hover:text-sky-900"
        >
          Verification results
        </Link>
        . It is not merged into this demo ledger.
      </Alert>

      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface p-4 text-[11px] leading-relaxed text-muted-2">
        <History className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <p>
          Phase 3 dependency: a paginated history endpoint with retention rules,
          issuer scoping, and stable result identifiers is required before this
          page can present live audit records.
        </p>
      </div>
    </div>
  );
}
