"use client";

import Link from "next/link";
import { ArrowUpRight, FileSearch } from "lucide-react";

import { useDemoMode } from "@/components/providers/demo-mode-provider";
import { StatusBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DASHBOARD_DEMO_ACTIVITY,
  type DemoActivityItem,
} from "@/lib/mock-dashboard";
import { overallStatusMeta } from "@/lib/status";
import { cn } from "@/lib/utils";

export function ActivityTable({ className }: { className?: string }) {
  const { demoMode, isHydrated } = useDemoMode();
  const rows = demoMode ? DASHBOARD_DEMO_ACTIVITY : [];

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader
        title="Recent activity"
        description="Latest certificate verification checks across the workspace."
        action={
          <Link
            href="/console/history"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:rounded"
          >
            View all
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />
      <CardContent className="p-0">
        {!isHydrated ? (
          <div className="space-y-3 border-t border-border p-6" aria-busy="true">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={FileSearch}
            title="No verification activity"
            description="Verify a document or enable Demo data from the user menu to inspect sample records."
            action={
              <Link
                href="/console/verify"
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                Verify document
              </Link>
            }
            className="rounded-none border-0 border-t border-border py-10"
          />
        ) : (
          <>
            <ul className="divide-y divide-border border-t border-border md:hidden">
              {rows.map((item) => (
                <ActivityCard key={item.id} item={item} />
              ))}
            </ul>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <caption className="sr-only">
                  Recent verification activity.
                </caption>
                <thead>
                  <tr className="border-y border-border bg-surface-2 text-xs font-medium tracking-normal text-muted">
                    <th scope="col" className="px-6 py-3 font-medium">
                      Document ID
                    </th>
                    <th scope="col" className="px-3 py-3 font-medium">
                      Student name
                    </th>
                    <th scope="col" className="px-3 py-3 font-medium">
                      Document type
                    </th>
                    <th scope="col" className="px-3 py-3 font-medium">
                      Status
                    </th>
                    <th scope="col" className="px-3 py-3 font-medium">
                      Date
                    </th>
                    <th scope="col" className="px-6 py-3 text-right font-medium">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((item) => (
                    <ActivityRow key={item.id} item={item} />
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function ActivityCard({ item }: { item: DemoActivityItem }) {
  const meta = overallStatusMeta(item.status, item.reason);

  return (
    <li className="p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">
            {item.studentName}
          </p>
          <p className="mt-0.5 truncate font-mono text-xs text-muted">
            {item.documentId}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <StatusBadge tone={meta.tone} icon={meta.icon} title={meta.description}>
            {meta.label}
          </StatusBadge>
          {meta.reason ? (
            <p className="mt-1 text-xs text-muted">
              {meta.label} · {meta.reason}
            </p>
          ) : null}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div>
          <p className="text-muted">Document type</p>
          <p className="mt-0.5 font-medium text-foreground">
            {item.documentType}
          </p>
        </div>
        <div className="text-right tabular-nums">
          <p className="text-muted">Date</p>
          <p className="mt-0.5 font-medium text-foreground">
            {item.dateLabel} · {item.timeLabel}
          </p>
        </div>
      </div>
      <Link
        href="/console/history"
        className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-strong"
      >
        View history
        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </li>
  );
}

function ActivityRow({ item }: { item: DemoActivityItem }) {
  const meta = overallStatusMeta(item.status, item.reason);

  return (
    <tr className="transition-colors hover:bg-surface-2/60">
      <td className="whitespace-nowrap px-6 py-3.5 font-mono text-xs text-muted">
        {item.documentId}
      </td>
      <td className="px-3 py-3.5">
        <p className="font-medium text-foreground">{item.studentName}</p>
        <p className="mt-0.5 max-w-[180px] truncate text-xs text-muted">
          {item.fileName}
        </p>
      </td>
      <td className="whitespace-nowrap px-3 py-3.5 text-sm text-muted">
        {item.documentType}
      </td>
      <td className="px-3 py-3.5">
        <div className="flex flex-col items-start gap-1">
          <StatusBadge tone={meta.tone} icon={meta.icon} title={meta.description}>
            {meta.label}
          </StatusBadge>
          {meta.reason ? (
            <span className="whitespace-nowrap text-xs text-muted">
              {meta.label} · {meta.reason}
            </span>
          ) : null}
        </div>
      </td>
      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-muted tabular-nums">
        <span className="block text-foreground">{item.dateLabel}</span>
        <span className="mt-0.5 block">{item.timeLabel}</span>
      </td>
      <td className="px-6 py-3.5 text-right">
        <Link
          href="/console/history"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:rounded"
          aria-label={`View verification history for ${item.documentId}`}
        >
          View
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </td>
    </tr>
  );
}
