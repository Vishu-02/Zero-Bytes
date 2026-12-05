import type { Metadata } from "next";
import Link from "next/link";
import {
  FilePlus2,
  Files,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

import { ActivityTable } from "@/components/dashboard/activity-table";
import { ApiStatusCard } from "@/components/dashboard/api-status-card";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { StatCard } from "@/components/dashboard/stat-card";
import { VerificationOverview } from "@/components/dashboard/verification-overview";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { DASHBOARD_DEMO_TOTALS } from "@/lib/mock-dashboard";

export const metadata: Metadata = {
  title: { absolute: "Dashboard · DocuProof" },
};

const numberFormatter = new Intl.NumberFormat("en-US");

export default function DashboardPage() {
  const totals = DASHBOARD_DEMO_TOTALS;
  const percent = (value: number) =>
    `${((value / totals.totalVerified) * 100).toFixed(1)}%`;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Verification dashboard"
        description="Monitor document issuance and verification outcomes, review recent activity, and move quickly between trust workflows."
        meta={
          <Badge variant="warning" className="w-fit">
            Demo workspace data
          </Badge>
        }
        actions={
          <>
            <Link
              href="/verify"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              <ScanSearch className="h-4 w-4" aria-hidden="true" />
              Verify document
            </Link>
            <Link
              href="/issue"
              className={buttonVariants({ variant: "secondary", size: "md" })}
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              Issue certificate
            </Link>
          </>
        }
      />

      <Alert variant="info" title="Illustrative data is in use">
        The proposed API contract does not yet define dashboard metrics,
        verification-history, or user-account endpoints. Every metric and record
        on this page is clearly labelled demo data. Backend health is live.
      </Alert>

      <section
        aria-label="Document metrics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label="Total Documents Issued"
          value={numberFormatter.format(totals.totalIssued)}
          hint="Illustrative · all time"
          icon={Files}
          tone="brand"
        />
        <StatCard
          label="Total Documents Verified"
          value={numberFormatter.format(totals.totalVerified)}
          hint="Illustrative · last 30 days"
          icon={ScanSearch}
          tone="info"
        />
        <StatCard
          label="Authentic Documents"
          value={numberFormatter.format(totals.authentic)}
          hint={`${percent(totals.authentic)} of demo verifications`}
          icon={ShieldCheck}
          tone="success"
        />
        <StatCard
          label="Suspicious Documents"
          value={numberFormatter.format(totals.suspicious)}
          hint={`${percent(totals.suspicious)} flagged for review`}
          icon={ShieldAlert}
          tone="danger"
        />
      </section>

      <div className="grid gap-5 xl:grid-cols-3">
        <VerificationOverview className="xl:col-span-2" />
        <QuickActions />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <ActivityTable className="xl:col-span-2" />
        <ApiStatusCard />
      </div>
    </div>
  );
}
