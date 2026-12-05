"use client";

import Link from "next/link";
import {
  FilePlus2,
  Files,
  History,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

import { ActivityTable } from "@/components/dashboard/activity-table";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { StatCard } from "@/components/dashboard/stat-card";
import { VerificationOverview } from "@/components/dashboard/verification-overview";
import { useAuth } from "@/components/providers/auth-provider";
import { useDemoMode } from "@/components/providers/demo-mode-provider";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { DASHBOARD_DEMO_TOTALS } from "@/lib/mock-dashboard";

const numberFormatter = new Intl.NumberFormat("en-US");

export function DashboardView() {
  const { user } = useAuth();
  const { demoMode, isHydrated } = useDemoMode();
  const totals = DASHBOARD_DEMO_TOTALS;
  const isIssuer = user?.role === "issuer";
  const percent = (value: number) =>
    `${((value / totals.totalVerified) * 100).toFixed(1)}%`;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={isIssuer ? "Issuer Dashboard" : "Verifier Dashboard"}
        title={
          isIssuer
            ? user?.institution_name || "Institution issuance dashboard"
            : "Document verification dashboard"
        }
        description={
          isIssuer
            ? "Issue digitally signed certificates, monitor verification outcomes for your institution, and review audit activity."
            : "Upload certificates to verify Ed25519 QR signatures, inspect visible text against signed payloads, and review verification history."
        }
        actions={
          <>
            {isIssuer ? (
              <Link
                href="/console/issue"
                className={buttonVariants({ variant: "primary", size: "md" })}
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                Issue certificate
              </Link>
            ) : (
              <Link
                href="/console/verify"
                className={buttonVariants({ variant: "primary", size: "md" })}
              >
                <ScanSearch className="h-4 w-4" aria-hidden="true" />
                Verify document
              </Link>
            )}
            <Link
              href="/console/history"
              className={buttonVariants({ variant: "secondary", size: "md" })}
            >
              <History className="h-4 w-4" aria-hidden="true" />
              View history
            </Link>
          </>
        }
      />

      <section
        aria-label="Document metrics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {!isHydrated ? (
          Array.from({ length: 4 }).map((_, index) => (
            <Card key={index} className="p-6" aria-busy="true">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-4 h-9 w-20" />
              <Skeleton className="mt-3 h-3 w-32" />
            </Card>
          ))
        ) : (
          <>
            <StatCard
              label="Total documents issued"
              value={demoMode ? numberFormatter.format(totals.totalIssued) : "0"}
              hint={demoMode ? "All time" : "No records in live session"}
              icon={Files}
              tone="brand"
            />
            <StatCard
              label="Total documents verified"
              value={
                demoMode ? numberFormatter.format(totals.totalVerified) : "0"
              }
              hint={demoMode ? "Last 30 days" : "No records in live session"}
              icon={ScanSearch}
              tone="info"
            />
            <StatCard
              label="Authentic"
              value={demoMode ? numberFormatter.format(totals.authentic) : "0"}
              hint={
                demoMode
                  ? `${percent(totals.authentic)} of verifications`
                  : "0.0% of verifications"
              }
              icon={ShieldCheck}
              tone="success"
            />
            <StatCard
              label="Tampered"
              value={demoMode ? numberFormatter.format(totals.tampered) : "0"}
              hint={
                demoMode
                  ? `${percent(totals.tampered)} signature or content mismatch`
                  : "0.0% flagged"
              }
              icon={ShieldAlert}
              tone="danger"
            />
          </>
        )}
      </section>

      <div className="grid gap-5 xl:grid-cols-3">
        <VerificationOverview className="xl:col-span-2" />
        <QuickActions />
      </div>

      <ActivityTable />
    </div>
  );
}
