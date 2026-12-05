import type { LucideIcon } from "lucide-react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type StatTone = "brand" | "success" | "warning" | "danger";

const toneStyles: Record<
  StatTone,
  { icon: string; accent: string; dot: string }
> = {
  brand: {
    icon: "border-primary/25 bg-primary/10 text-primary",
    accent: "from-primary/[0.07]",
    dot: "bg-primary",
  },
  success: {
    icon: "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
    accent: "from-emerald-400/[0.07]",
    dot: "bg-emerald-400",
  },
  warning: {
    icon: "border-amber-400/25 bg-amber-400/10 text-amber-300",
    accent: "from-amber-400/[0.07]",
    dot: "bg-amber-400",
  },
  danger: {
    icon: "border-rose-400/25 bg-rose-400/10 text-rose-300",
    accent: "from-rose-400/[0.07]",
    dot: "bg-rose-400",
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
        "relative overflow-hidden p-5 transition-colors hover:border-border-strong/80",
        className,
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b to-transparent opacity-80",
          styles.accent,
        )}
        aria-hidden="true"
      />
      <div className="relative flex items-start justify-between gap-3">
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
      <p className="relative mt-4 text-3xl font-semibold tracking-tight text-foreground tabular-nums">
        {value}
      </p>
      <p className="relative mt-2 flex items-center gap-2 text-[11px] text-muted-2">
        <span
          className={cn("h-1.5 w-1.5 rounded-full", styles.dot)}
          aria-hidden="true"
        />
        {hint}
      </p>
    </Card>
  );
}
