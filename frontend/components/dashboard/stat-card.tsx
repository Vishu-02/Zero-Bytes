import type { LucideIcon } from "lucide-react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type StatTone = "brand" | "info" | "success" | "warning" | "danger";

const toneStyles: Record<
  StatTone,
  { icon: string; dot: string; value: string }
> = {
  brand: {
    icon: "border-primary/15 bg-primary/[0.07] text-primary",
    dot: "bg-primary",
    value: "text-foreground",
  },
  info: {
    icon: "border-sky-200 bg-sky-50 text-sky-600",
    dot: "bg-sky-500",
    value: "text-foreground",
  },
  success: {
    icon: "border-emerald-200 bg-emerald-50 text-emerald-600",
    dot: "bg-emerald-500",
    value: "text-foreground",
  },
  warning: {
    icon: "border-amber-200 bg-amber-50 text-amber-600",
    dot: "bg-amber-500",
    value: "text-foreground",
  },
  danger: {
    icon: "border-rose-200 bg-rose-50 text-rose-600",
    dot: "bg-rose-500",
    value: "text-foreground",
  },
};

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "brand",
  className,
}: {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  tone?: StatTone;
  className?: string;
}) {
  const styles = toneStyles[tone];

  return (
    <Card
      className={cn(
        "relative overflow-hidden p-5 transition-colors hover:border-border-strong",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-2">
          {label}
        </p>
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
            styles.icon,
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <p
        className={cn(
          "mt-4 text-3xl font-semibold tracking-tight tabular-nums",
          styles.value,
        )}
      >
        {value}
      </p>
      <p className="mt-2 flex items-center gap-2 text-[11px] text-muted-2">
        <span
          className={cn("h-1.5 w-1.5 rounded-full", styles.dot)}
          aria-hidden="true"
        />
        {hint}
      </p>
    </Card>
  );
}
