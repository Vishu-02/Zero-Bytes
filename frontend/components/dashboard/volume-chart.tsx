import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { DASHBOARD_DEMO_WEEKLY_VOLUME } from "@/lib/mock-dashboard";
import { cn } from "@/lib/utils";

export function VolumeChart({ className }: { className?: string }) {
  const maximum = Math.max(
    ...DASHBOARD_DEMO_WEEKLY_VOLUME.map((point) => point.count),
  );
  const total = DASHBOARD_DEMO_WEEKLY_VOLUME.reduce(
    (sum, point) => sum + point.count,
    0,
  );

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        title="Verification volume"
        description="Documents processed over the last seven days."
        action={<Badge variant="neutral">Demo data</Badge>}
      />
      <CardContent className="flex flex-1 flex-col">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {total.toLocaleString("en-US")}
            </p>
            <p className="mt-1 text-[11px] text-muted-2">
              Total verifications · illustrative
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2.5 py-1 text-[11px] text-muted">
            <span
              className="h-1.5 w-1.5 rounded-full bg-primary"
              aria-hidden="true"
            />
            Last 7 days
          </span>
        </div>

        <div
          className="mt-6 flex h-40 items-end gap-2 sm:gap-3"
          role="group"
          aria-label="Illustrative daily verification volume for the last seven days"
        >
          {DASHBOARD_DEMO_WEEKLY_VOLUME.map((point) => {
            const height = Math.max(8, Math.round((point.count / maximum) * 100));

            return (
              <div
                key={point.day}
                className="group flex h-full min-w-0 flex-1 flex-col justify-end"
              >
                <div
                  role="img"
                  aria-label={`${point.day}: ${point.count} verifications`}
                  title={`${point.day}: ${point.count}`}
                  className="relative w-full rounded-t-md border border-primary/20 bg-gradient-to-t from-primary/10 via-primary/30 to-primary/70 transition-colors group-hover:from-primary/20 group-hover:to-primary"
                  style={{ height: `${height}%` }}
                />
                <span className="mt-2 truncate text-center text-[10px] font-medium uppercase tracking-wider text-muted-2">
                  {point.day}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
