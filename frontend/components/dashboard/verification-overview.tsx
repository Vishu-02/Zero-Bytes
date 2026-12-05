"use client";

import { Eye, HelpCircle, ShieldAlert, ShieldCheck } from "lucide-react";

import { useDemoMode } from "@/components/providers/demo-mode-provider";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { DASHBOARD_DEMO_TOTALS } from "@/lib/mock-dashboard";
import { cn } from "@/lib/utils";

const numberFormatter = new Intl.NumberFormat("en-US");

const segments = [
  {
    key: "authentic",
    label: "Authentic",
    description: "Valid signature and matching visible content.",
    icon: ShieldCheck,
    iconColor: "text-emerald-700",
    bar: "bg-emerald-500",
  },
  {
    key: "tampered",
    label: "Tampered",
    description: "Signature invalid or visible content mismatch.",
    icon: ShieldAlert,
    iconColor: "text-rose-700",
    bar: "bg-rose-500",
  },
  {
    key: "unverifiable",
    label: "Unverifiable",
    description: "QR code unreadable or signature missing.",
    icon: HelpCircle,
    iconColor: "text-slate-600",
    bar: "bg-slate-400",
  },
  {
    key: "needsReview",
    label: "Needs review",
    description: "Visual or layout anomaly flagged for inspection.",
    icon: Eye,
    iconColor: "text-amber-700",
    bar: "bg-amber-500",
  },
] as const;

export function VerificationOverview({ className }: { className?: string }) {
  const { demoMode, isHydrated } = useDemoMode();
  const totals = DASHBOARD_DEMO_TOTALS;
  const denominator = totals.totalVerified || 1;

  const values = {
    authentic: totals.authentic,
    tampered: totals.tampered,
    unverifiable: totals.unverifiable,
    needsReview: totals.needsReview,
  };
  const authenticPercent = ((totals.authentic / denominator) * 100).toFixed(1);

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        title="Verification overview"
        description="Outcome distribution across the four verification states."
      />

      <CardContent className="flex flex-1 flex-col">
        {!isHydrated ? (
          <div className="space-y-4" aria-busy="true" aria-live="polite">
            <Skeleton className="h-8 w-36" />
            <Skeleton className="h-3 w-full rounded-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : !demoMode ? (
          <EmptyState
            icon={ShieldCheck}
            title="No verification summary yet"
            description="Enable Demo data from the user menu or verify certificates to populate outcome metrics."
            className="flex-1 py-8"
          />
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {numberFormatter.format(totals.totalVerified)}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Total verifications · last 30 days
                </p>
              </div>
              <p className="text-xs text-muted tabular-nums">
                Authentic{" "}
                <span className="font-semibold text-foreground">
                  {authenticPercent}%
                </span>
              </p>
            </div>

            <div
              className="mt-5 flex h-3 overflow-hidden rounded-full bg-surface-3"
              role="img"
              aria-label={`Verification outcomes: ${numberFormatter.format(totals.authentic)} authentic, ${numberFormatter.format(totals.tampered)} tampered, ${numberFormatter.format(totals.unverifiable)} unverifiable, and ${numberFormatter.format(totals.needsReview)} needs review.`}
            >
              {segments.map((segment) => {
                const value = values[segment.key];
                const width = Math.max(2, (value / denominator) * 100);

                return (
                  <span
                    key={segment.key}
                    className={segment.bar}
                    style={{ width: `${width}%` }}
                    title={`${segment.label}: ${numberFormatter.format(value)}`}
                  />
                );
              })}
            </div>

            <dl className="mt-6 divide-y divide-border">
              {segments.map((segment) => {
                const value = values[segment.key];
                const percentage = (value / denominator) * 100;
                const Icon = segment.icon;

                return (
                  <div
                    key={segment.key}
                    className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                  >
                    <dt className="min-w-0">
                      <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                        <Icon
                          className={cn("h-4 w-4 shrink-0", segment.iconColor)}
                          aria-hidden="true"
                        />
                        {segment.label}
                      </span>
                      <span className="mt-0.5 block pl-6 text-xs leading-relaxed text-muted">
                        {segment.description}
                      </span>
                    </dt>
                    <dd className="shrink-0 text-right">
                      <span className="block text-sm font-semibold tabular-nums text-foreground">
                        {numberFormatter.format(value)}
                      </span>
                      <span className="block text-xs tabular-nums text-muted">
                        {percentage.toFixed(1)}%
                      </span>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </>
        )}
      </CardContent>
    </Card>
  );
}
