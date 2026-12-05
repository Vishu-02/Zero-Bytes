import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { DASHBOARD_DEMO_TOTALS } from "@/lib/mock-dashboard";
import { cn } from "@/lib/utils";

const numberFormatter = new Intl.NumberFormat("en-US");

const segments = [
  {
    key: "authentic",
    label: "Authentic",
    description: "Signature valid and visible content consistent.",
    bar: "bg-emerald-500",
    dot: "bg-emerald-500",
  },
  {
    key: "suspicious",
    label: "Tampered or suspicious",
    description: "Content mismatch or visual anomaly flagged for review.",
    bar: "bg-amber-500",
    dot: "bg-amber-500",
  },
  {
    key: "failed",
    label: "Verification failed",
    description: "QR or signature could not be verified.",
    bar: "bg-rose-500",
    dot: "bg-rose-500",
  },
] as const;

export function VerificationOverview({ className }: { className?: string }) {
  const totals = DASHBOARD_DEMO_TOTALS;
  const denominator = totals.totalVerified || 1;

  const values = {
    authentic: totals.authentic,
    suspicious: totals.suspicious,
    failed: totals.failed,
  };
  const authenticPercent = ((totals.authentic / denominator) * 100).toFixed(1);

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        title="Verification overview"
        description="Illustrative outcome distribution for the current demo workspace."
        action={<Badge variant="warning">Demo data</Badge>}
      />

      <CardContent className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {numberFormatter.format(totals.totalVerified)}
            </p>
            <p className="mt-1 text-[11px] text-muted-2">
              Total demo verifications · last 30 days
            </p>
          </div>
          <p className="text-[11px] text-muted-2">
            Authentic{" "}
            <span className="font-semibold text-foreground">
              {authenticPercent}%
            </span>
          </p>
        </div>

        <div
          className="mt-5 flex h-3 overflow-hidden rounded-full bg-surface-3"
          role="img"
          aria-label={`Demo verification outcomes: ${numberFormatter.format(totals.authentic)} authentic, ${numberFormatter.format(totals.suspicious)} tampered or suspicious, and ${numberFormatter.format(totals.failed)} verification failed.`}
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

            return (
              <div
                key={segment.key}
                className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
              >
                <dt className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <span
                      className={cn("h-2 w-2 rounded-full", segment.dot)}
                      aria-hidden="true"
                    />
                    {segment.label}
                  </span>
                  <span className="mt-0.5 block pl-4 text-[11px] leading-relaxed text-muted-2">
                    {segment.description}
                  </span>
                </dt>
                <dd className="shrink-0 text-right">
                  <span className="block text-sm font-semibold tabular-nums text-foreground">
                    {numberFormatter.format(value)}
                  </span>
                  <span className="block text-[11px] tabular-nums text-muted-2">
                    {percentage.toFixed(1)}%
                  </span>
                </dd>
              </div>
            );
          })}
        </dl>

        <p className="mt-4 border-t border-border pt-3 text-[10px] leading-relaxed text-muted-2">
          Demo categories sum to the total verified count. They are not
          calculated from live documents or backend history.
        </p>
      </CardContent>
    </Card>
  );
}
