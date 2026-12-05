import * as React from "react";

import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral"
  | "brand";

const variantStyles: Record<BadgeVariant, string> = {
  success:
    "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
  warning: "border-amber-400/25 bg-amber-400/10 text-amber-200",
  danger: "border-rose-400/25 bg-rose-400/10 text-rose-200",
  info: "border-sky-400/25 bg-sky-400/10 text-sky-200",
  neutral: "border-border bg-surface-2 text-muted",
  brand: "border-primary/30 bg-primary/10 text-primary",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({
  className,
  variant = "neutral",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide",
        variantStyles[variant],
        className,
      )}
      {...props}
    />
  );
}

export function StatusDot({
  tone = "neutral",
  pulse = false,
  className,
}: {
  tone?: BadgeVariant;
  pulse?: boolean;
  className?: string;
}) {
  const dotColor: Record<BadgeVariant, string> = {
    success: "bg-emerald-400",
    warning: "bg-amber-400",
    danger: "bg-rose-400",
    info: "bg-sky-400",
    neutral: "bg-slate-400",
    brand: "bg-primary",
  };

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block h-1.5 w-1.5 shrink-0 rounded-full",
        dotColor[tone],
        pulse && "animate-pulse-soft",
        className,
      )}
    />
  );
}

export function StatusBadge({
  tone = "neutral",
  children,
  pulse = false,
  className,
}: {
  tone?: BadgeVariant;
  children: React.ReactNode;
  pulse?: boolean;
  className?: string;
}) {
  return (
    <Badge variant={tone} className={className}>
      <StatusDot tone={tone} pulse={pulse} />
      {children}
    </Badge>
  );
}
