import Link from "next/link";
import { ShieldCheck } from "lucide-react";

import { cn } from "@/lib/utils";

export function Logo({
  name,
  team,
  variant = "dark",
  className,
}: {
  name: string;
  team: string;
  variant?: "light" | "dark";
  className?: string;
}) {
  const onDark = variant === "dark";

  return (
    <Link
      href="/"
      aria-label={`${name} home`}
      className={cn(
        "group inline-flex items-center gap-2.5 rounded-lg",
        className,
      )}
    >
      <span
        className={cn(
          "relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border",
          onDark
            ? "border-cyan-300/25 bg-cyan-300/10 text-cyan-300"
            : "border-teal-700/20 bg-teal-700/[0.07] text-teal-800",
        )}
      >
        <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
        <span
          aria-hidden="true"
          className={cn(
            "absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border-2",
            onDark
              ? "border-[#060b18] bg-emerald-400"
              : "border-white bg-emerald-500",
          )}
        />
      </span>
      <span className="min-w-0">
        <span
          className={cn(
            "block text-[15px] font-semibold leading-tight tracking-[-0.01em]",
            onDark ? "text-white" : "text-[var(--lp-ink)]",
          )}
        >
          {name}
        </span>
        <span
          className={cn(
            "block text-[10px] font-medium uppercase leading-tight tracking-[0.16em]",
            onDark ? "text-slate-400" : "text-[var(--lp-muted)]",
          )}
        >
          by {team}
        </span>
      </span>
    </Link>
  );
}
