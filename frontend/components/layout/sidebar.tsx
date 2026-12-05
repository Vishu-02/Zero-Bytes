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
        <Brand variant="dark" />
      </div>

      <nav
        aria-label="Primary navigation"
        className="flex-1 overflow-y-auto px-3 pb-4"
      >
        <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-sidebar-muted">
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
                    "group relative flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60",
                    active
                      ? "border-cyan-400/15 bg-cyan-400/[0.08] text-sidebar-foreground"
                      : "border-transparent text-sidebar-muted hover:border-sidebar-border hover:bg-sidebar-2 hover:text-sidebar-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors",
                      active
                        ? "border-cyan-400/20 bg-cyan-400/10 text-cyan-300"
                        : "border-sidebar-border bg-sidebar-2 text-sidebar-muted group-hover:text-sidebar-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {item.label}
                    </span>
                    <span className="block truncate text-[11px] text-sidebar-muted">
                      {item.description}
                    </span>
                  </span>
                  {active ? (
                    <ChevronRight
                      className="h-3.5 w-3.5 shrink-0 text-cyan-300"
                      aria-hidden="true"
                    />
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mt-6 rounded-xl border border-sidebar-border bg-white/[0.03] p-3">
          <div className="flex items-start gap-2.5">
            <LockKeyhole
              className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300/80"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-sidebar-foreground">
                Backend-held trust layer
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-sidebar-muted">
                Ed25519 signing, QR decoding, OCR, and forensic comparison run
                on the FastAPI backend — never in this browser bundle.
              </p>
            </div>
          </div>
        </div>
      </nav>

      <div className="border-t border-sidebar-border p-4">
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

  const badgeClass =
    tone === "success"
      ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
      : tone === "danger"
        ? "border-rose-400/20 bg-rose-400/10 text-rose-300"
        : "border-sky-400/20 bg-sky-400/10 text-sky-300";

  return (
    <div className="rounded-xl border border-sidebar-border bg-white/[0.03] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-muted">
          <Server className="h-3.5 w-3.5" aria-hidden="true" />
          Backend
        </span>
        <Badge variant={tone} className={badgeClass}>
          <StatusDot tone={tone} pulse={status === "loading" || isRefreshing} />
          {label}
        </Badge>
      </div>

      <p
        className="mt-2 truncate font-mono text-[10px] text-sidebar-muted"
        title={API_BASE_URL}
      >
        {truncateMiddle(API_BASE_URL, 38)}
      </p>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-[10px] text-sidebar-muted">
          {status === "online" && data
            ? `v${data.version} · GET /health`
            : "GET /health"}
        </span>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={isRefreshing}
          className="rounded-md p-1 text-sidebar-muted transition-colors hover:bg-sidebar-3 hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 disabled:opacity-50"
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
        <p className="mt-2 line-clamp-2 text-[10px] leading-relaxed text-rose-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
