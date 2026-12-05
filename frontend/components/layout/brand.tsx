import Link from "next/link";
import { ShieldCheck } from "lucide-react";

import { cn } from "@/lib/utils";

export function Brand({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      href="/"
      className={cn(
        "group flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60",
        className,
      )}
      aria-label="DocuProof dashboard"
    >
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-gradient-to-br from-primary/20 via-cyan-500/10 to-indigo-500/20 text-primary shadow-[0_0_22px_-8px_rgba(34,211,238,0.75)]">
        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        <span
          className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-background bg-emerald-400"
          aria-hidden="true"
        />
      </span>
      {!compact ? (
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold tracking-tight text-foreground">
            DocuProof
          </span>
          <span className="block text-[10px] font-medium uppercase tracking-[0.16em] text-muted-2">
            Zero-Bytes · Trust Console
          </span>
        </span>
      ) : null}
    </Link>
  );
}
