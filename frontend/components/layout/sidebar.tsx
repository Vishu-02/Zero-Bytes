"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronRight,
  LockKeyhole,
  RefreshCw,
  Server,
} from "lucide-react";

import { Brand } from "@/components/layout/brand";
import { useApiHealth } from "@/components/providers/api-health-provider";
import { Badge, StatusDot } from "@/components/ui/badge";
import { API_BASE_URL } from "@/lib/api";
import { isNavItemActive, NAV_ITEMS } from "@/lib/navigation";
import { cn, truncateMiddle } from "@/lib/utils";

export function SidebarContent({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <div className={cn("flex h-full flex-col", className)}>
      <div className="px-5 pb-6 pt-6">
        <Brand />
      </div>

      <nav
        aria-label="Primary navigation"
        className="flex-1 overflow-y-auto px-3 pb-4"
      >
        <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-2">
          Workspace
        </p>
        <ul className="mt-2 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = isNavItemActive(pathname, item);
            const Icon = item.icon;

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60",
                    active
                      ? "border-primary/25 bg-primary/[0.08] text-foreground"
                      : "border-transparent text-muted hover:border-border hover:bg-surface-2 hover:text-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors",
                      active
                        ? "border-primary/30 bg-primary/10 text-primary"
                        : "border-border bg-surface-2/70 text-muted group-hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {item.label}
                    </span>
                    <span className="block truncate text-[11px] text-muted-2">
                      {item.description}
                    </span>
                  </span>
                  {active ? (
                    <ChevronRight
                      className="h-3.5 w-3.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mt-6 rounded-xl border border-border/80 bg-surface-2/40 p-3">
          <div className="flex items-start gap-2.5">
            <LockKeyhole
              className="mt-0.5 h-4 w-4 shrink-0 text-primary/80"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground">
                Backend-held trust layer
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-2">
                Ed25519 signing, QR decoding, OCR, and forensic comparison run
                on the FastAPI backend — never in this browser bundle.
              </p>
            </div>
          </div>
        </div>
      </nav>

      <div className="border-t border-border p-4">
        <ApiStatusPanel />
      </div>
    </div>
  );
}

function ApiStatusPanel() {
  const { status, data, error, isRefreshing, refresh } = useApiHealth();

  const tone =
    status === "online" ? "success" : status === "offline" ? "danger" : "info";

  const label =
    status === "online"
      ? "Online"
      : status === "offline"
        ? "Offline"
        : "Checking";

  return (
    <div className="rounded-xl border border-border bg-surface-2/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-2">
          <Server className="h-3.5 w-3.5" aria-hidden="true" />
          Backend
        </span>
        <Badge variant={tone} className="px-2 py-0">
          <StatusDot
            tone={tone}
            pulse={status === "loading" || isRefreshing}
          />
          {label}
        </Badge>
      </div>

      <p
        className="mt-2 truncate font-mono text-[10px] text-muted-2"
        title={API_BASE_URL}
      >
        {truncateMiddle(API_BASE_URL, 38)}
      </p>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-[10px] text-muted-2">
          {status === "online" && data
            ? `v${data.version} · GET /health`
            : "GET /health"}
        </span>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={isRefreshing}
          className="rounded-md p-1 text-muted-2 transition-colors hover:bg-surface-3 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 disabled:opacity-50"
          aria-label="Refresh backend health"
          title="Refresh backend health"
        >
          <RefreshCw
            className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")}
            aria-hidden="true"
          />
        </button>
      </div>

      {status === "offline" && error ? (
        <p className="mt-2 line-clamp-2 text-[10px] leading-relaxed text-rose-300/90">
          {error}
        </p>
      ) : null}
    </div>
  );
}
