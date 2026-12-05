import * as React from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral"
  | "brand";

const variantStyles: Record<BadgeVariant, string> = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  danger: "border-rose-200 bg-rose-50 text-rose-800",
  info: "border-sky-200 bg-sky-50 text-sky-800",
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
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium",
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
    neutral: "bg-slate-500",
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
  icon: Icon,
  children,
  pulse = false,
  className,
  title,
}: {
  tone?: BadgeVariant;
  icon?: LucideIcon;
  children: React.ReactNode;
  pulse?: boolean;
  className?: string;
  title?: string;
}) {
  return (
    <Badge variant={tone} className={className} title={title}>
      {Icon ? (
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <StatusDot tone={tone} pulse={pulse} />
      )}
      {children}
    </Badge>
  );
}
