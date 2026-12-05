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
        title="Recent verification activity"
        description="Illustrative records for UI development — not live verification results."
        action={<Badge variant="warning">Demo data</Badge>}
      />
      <CardContent className="p-0">
        {DASHBOARD_DEMO_ACTIVITY.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-muted">
            No verification activity to display.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-border/70 border-t border-border md:hidden">
              {DASHBOARD_DEMO_ACTIVITY.map((item) => (
                <ActivityCard key={item.id} item={item} />
              ))}
            </ul>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[620px] border-collapse text-left text-sm">
                <caption className="sr-only">
                  Recent verification activity. Illustrative demo data only.
                </caption>
                <thead>
                  <tr className="border-y border-border bg-surface-2/50 text-[10px] uppercase tracking-[0.14em] text-muted-2">
                    <th scope="col" className="px-5 py-2.5 font-medium">
                      Verification
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Document
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Status
                    </th>
                    <th scope="col" className="px-5 py-2.5 text-right font-medium">
                      Submitted
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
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
          <p className="text-sm font-medium text-foreground">{item.recipient}</p>
          <p className="mt-0.5 truncate font-mono text-[10px] text-muted-2">
            {item.fileName}
          </p>
        </div>
        <StatusBadge tone={meta.tone}>{meta.shortLabel}</StatusBadge>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-3 text-[10px] text-muted-2">
        <span className="font-mono">{item.id}</span>
        <span>{item.submittedLabel}</span>
      </div>
    </li>
  );
}

function ActivityRow({ item }: { item: DemoActivityItem }) {
  const meta = overallStatusMeta(item.status);

  return (
    <tr className="transition-colors hover:bg-surface-2/40">
      <td className="px-5 py-3 font-mono text-[11px] text-muted-2">
        {item.id}
      </td>
      <td className="px-3 py-3">
        <p className="font-medium text-foreground">{item.recipient}</p>
        <p className="mt-0.5 max-w-[220px] truncate font-mono text-[10px] text-muted-2">
          {item.fileName}
        </p>
      </td>
      <td className="px-3 py-3">
        <StatusBadge tone={meta.tone}>{meta.shortLabel}</StatusBadge>
      </td>
      <td className="whitespace-nowrap px-5 py-3 text-right text-[11px] text-muted-2">
        {item.submittedLabel}
      </td>
    </tr>
  );
}
