import type { Metadata } from "next";
import Link from "next/link";
import {
  ClipboardList,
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
import { VolumeChart } from "@/components/dashboard/volume-chart";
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
        description="Monitor document authenticity outcomes, review suspicious activity, and move quickly between issuance and verification."
        meta={
          <Badge variant="warning" className="w-fit">
            Demo metrics — live history API pending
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

      <Alert
        variant="info"
        title="Illustrative data is in use"
        className="animate-fade-up"
      >
        The proposed API contract does not yet define a dashboard metrics or
        verification-history endpoint. All figures and recent activity on this
        page are clearly labelled demo data for UI development. Backend health
        is live.
      </Alert>

      <section aria-label="Verification summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total documents verified"
          value={numberFormatter.format(totals.totalVerified)}
          hint="Illustrative volume · last 7 days"
          icon={Files}
          tone="brand"
        />
        <StatCard
          label="Authentic documents"
          value={numberFormatter.format(totals.authentic)}
          hint={`${percent(totals.authentic)} of demo verifications`}
          icon={ShieldCheck}
          tone="success"
        />
        <StatCard
          label="Suspicious documents"
          value={numberFormatter.format(totals.suspicious)}
          hint={`${percent(totals.suspicious)} flagged for review`}
          icon={ShieldAlert}
          tone="danger"
        />
        <StatCard
          label="Review queue"
          value={numberFormatter.format(totals.reviewQueue)}
          hint={`${percent(totals.reviewQueue)} awaiting manual review`}
          icon={ClipboardList}
          tone="warning"
        />
      </section>

      <div className="grid gap-5 xl:grid-cols-3">
        <VolumeChart className="xl:col-span-2" />
        <QuickActions />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <ActivityTable className="xl:col-span-2" />
        <ApiStatusCard />
      </div>
    </div>
  );
}
