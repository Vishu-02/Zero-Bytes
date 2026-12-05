import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Badge, StatusBadge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  DASHBOARD_DEMO_ACTIVITY,
  type DemoActivityItem,
} from "@/lib/mock-dashboard";
import { overallStatusMeta } from "@/lib/status";
import { cn } from "@/lib/utils";

export function ActivityTable({ className }: { className?: string }) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader
        title="Recent activity"
        description="Illustrative document verification records for UI development — not live backend results."
        action={<Badge variant="warning">Demo data</Badge>}
      />
      <CardContent className="p-0">
        {DASHBOARD_DEMO_ACTIVITY.length === 0 ? (
          <p className="border-t border-border px-5 py-8 text-sm text-muted">
            No recent activity to display.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-border border-t border-border md:hidden">
              {DASHBOARD_DEMO_ACTIVITY.map((item) => (
                <ActivityCard key={item.id} item={item} />
              ))}
            </ul>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[660px] border-collapse text-left text-sm">
                <caption className="sr-only">
                  Recent verification activity. Illustrative demo data only.
                </caption>
                <thead>
                  <tr className="border-y border-border bg-surface-2 text-[10px] uppercase tracking-[0.14em] text-muted-2">
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Document ID
                    </th>
                    <th scope="col" className="px-2.5 py-2.5 font-medium">
                      Student name
                    </th>
                    <th scope="col" className="px-2.5 py-2.5 font-medium">
                      Document type
                    </th>
                    <th scope="col" className="px-2.5 py-2.5 font-medium">
                      Verification status
                    </th>
                    <th scope="col" className="px-2.5 py-2.5 font-medium">
                      Date
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {DASHBOARD_DEMO_ACTIVITY.map((item) => (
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
  const meta = overallStatusMeta(item.status);

  return (
    <li className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">
            {item.studentName}
          </p>
          <p className="mt-0.5 truncate font-mono text-[10px] text-muted-2">
            {item.documentId}
          </p>
        </div>
        <StatusBadge tone={meta.tone} title={meta.description}>
          {meta.shortLabel}
        </StatusBadge>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-2">
            Document type
          </p>
          <p className="mt-0.5 text-muted">{item.documentType}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-wider text-muted-2">
            Date
          </p>
          <p className="mt-0.5 text-muted">
            {item.dateLabel} · {item.timeLabel}
          </p>
        </div>
      </div>
      <Link
        href="/history"
        className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:text-primary-strong"
      >
        View history
        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
      </Link>
    </li>
  );
}

function ActivityRow({ item }: { item: DemoActivityItem }) {
  const meta = overallStatusMeta(item.status);

  return (
    <tr className="transition-colors hover:bg-surface-2/60">
      <td className="whitespace-nowrap px-3 py-3.5 font-mono text-[10px] text-muted">
        {item.documentId}
      </td>
      <td className="px-2.5 py-3.5">
        <p className="font-medium text-foreground">{item.studentName}</p>
        <p className="mt-0.5 max-w-[150px] truncate text-[10px] text-muted-2">
          {item.fileName}
        </p>
      </td>
      <td className="whitespace-nowrap px-2.5 py-3.5 text-xs text-muted">
        {item.documentType}
      </td>
      <td className="px-2.5 py-3.5">
        <StatusBadge tone={meta.tone} title={meta.description}>
          {meta.shortLabel}
        </StatusBadge>
      </td>
      <td className="whitespace-nowrap px-2.5 py-3.5 text-[11px] text-muted">
        <span className="block">{item.dateLabel}</span>
        <span className="mt-0.5 block text-muted-2">{item.timeLabel}</span>
      </td>
      <td className="px-3 py-3.5 text-right">
        <Link
          href="/history"
          className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:text-primary-strong"
          aria-label={`View verification history for ${item.documentId}`}
        >
          View
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </td>
    </tr>
  );
}
