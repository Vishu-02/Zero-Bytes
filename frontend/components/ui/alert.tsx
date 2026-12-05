import * as React from "react";
import {
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

export type AlertVariant = "info" | "success" | "warning" | "error";

const styles: Record<
  AlertVariant,
  { container: string; icon: string; title: string }
> = {
  info: {
    container: "border-sky-400/25 bg-sky-400/[0.07]",
    icon: "text-sky-300",
    title: "text-sky-100",
  },
  success: {
    container: "border-emerald-400/25 bg-emerald-400/[0.07]",
    icon: "text-emerald-300",
    title: "text-emerald-100",
  },
  warning: {
    container: "border-amber-400/25 bg-amber-400/[0.07]",
    icon: "text-amber-300",
    title: "text-amber-100",
  },
  error: {
    container: "border-rose-400/25 bg-rose-400/[0.07]",
    icon: "text-rose-300",
    title: "text-rose-100",
  },
};

const icons: Record<AlertVariant, LucideIcon> = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  error: CircleAlert,
};

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant;
  title?: string;
  action?: React.ReactNode;
}

export function Alert({
  className,
  variant = "info",
  title,
  action,
  children,
  ...props
}: AlertProps) {
  const Icon = icons[variant];
  const style = styles[variant];

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-xl border p-4",
        style.container,
        className,
      )}
      {...props}
    >
      <Icon
        className={cn("mt-0.5 h-4 w-4 shrink-0", style.icon)}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1 space-y-1 text-sm leading-relaxed text-muted">
        {title ? (
          <p className={cn("font-medium", style.title)}>{title}</p>
        ) : null}
        {children}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
