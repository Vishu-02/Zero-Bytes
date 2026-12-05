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
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  danger: "border-rose-200 bg-rose-50 text-rose-700",
  info: "border-sky-200 bg-sky-50 text-sky-700",
  neutral: "border-border bg-surface-2 text-muted",
  brand: "border-primary/20 bg-primary/[0.07] text-primary",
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
    success: "bg-emerald-500",
    warning: "bg-amber-500",
    danger: "bg-rose-500",
    info: "bg-sky-500",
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
  title,
}: {
  tone?: BadgeVariant;
  children: React.ReactNode;
  pulse?: boolean;
  className?: string;
  title?: string;
}) {
  return (
    <Badge variant={tone} className={className} title={title}>
      <StatusDot tone={tone} pulse={pulse} />
      {children}
    </Badge>
  );
}
