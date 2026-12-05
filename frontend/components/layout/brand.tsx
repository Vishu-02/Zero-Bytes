import Link from "next/link";
import { ShieldCheck } from "lucide-react";

import { cn } from "@/lib/utils";

export function Brand({
  compact = false,
  variant = "light",
  className,
}: {
  compact?: boolean;
  variant?: "light" | "dark";
  className?: string;
}) {
  const onDark = variant === "dark";

  return (
    <Link
      href="/"
      className={cn(
        "group flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60",
        className,
      )}
      aria-label="DocuProof dashboard"
    >
      <span
        className={cn(
          "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
          onDark
            ? "border-cyan-400/25 bg-cyan-400/10 text-cyan-300"
            : "border-primary/20 bg-primary/[0.07] text-primary",
        )}
      >
        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        <span
          className={cn(
            "absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border",
            onDark
              ? "border-sidebar bg-emerald-400"
              : "border-surface bg-emerald-500",
          )}
          aria-hidden="true"
        />
      </span>
      {!compact ? (
        <span className="min-w-0">
          <span
            className={cn(
              "block text-[15px] font-semibold tracking-tight",
              onDark ? "text-sidebar-foreground" : "text-foreground",
            )}
          >
            DocuProof
          </span>
          <span
            className={cn(
              "block text-[10px] font-medium uppercase tracking-[0.16em]",
              onDark ? "text-sidebar-muted" : "text-muted-2",
            )}
          >
            Zero-Bytes · Trust Console
          </span>
        </span>
      ) : null}
    </Link>
  );
}
