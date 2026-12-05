import type { Metadata } from "next";
import Link from "next/link";
import { ScanSearch } from "lucide-react";

import { HistoryTable } from "@/components/history/history-table";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Verification history",
};

/**
 * Developer note: When a paginated history/audit-log backend endpoint is
 * added, replace the seeded DemoMode data source inside HistoryTable.
 */
export default function VerificationHistoryPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Audit trail"
        title="Verification history"
        description="Review document verification outcomes, filter the ledger, and inspect record metadata."
        actions={
          <Link
            href="/console/verify"
            className={buttonVariants({ variant: "primary", size: "md" })}
          >
            <ScanSearch className="h-4 w-4" aria-hidden="true" />
            Verify a document
          </Link>
        }
      />

      <HistoryTable />
    </div>
  );
}
