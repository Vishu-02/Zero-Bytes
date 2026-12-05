"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";

import { SidebarContent } from "@/components/layout/sidebar";
import { useApiHealth } from "@/components/providers/api-health-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { useDemoMode } from "@/components/providers/demo-mode-provider";
import { Badge, StatusDot } from "@/components/ui/badge";
import { API_BASE_URL } from "@/lib/api";
import { getCurrentNavItem } from "@/lib/navigation";
import { cn, formatDateTime, truncateMiddle } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuPath, setMobileMenuPath] = React.useState<string | null>(
    null,
  );
  const drawerRef = React.useRef<HTMLDivElement>(null);
  const mobileOpen = mobileMenuPath === pathname;
  const closeMobileMenu = () => setMobileMenuPath(null);
  const currentItem = getCurrentNavItem(pathname);

  React.useEffect(() => {
    if (!mobileOpen) return;

    const originalOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";

    function getFocusableElements(): HTMLElement[] {
      const container = drawerRef.current;
      if (!container) return [];
      return Array.from(
        container.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuPath(null);
        return;
      }

      if (event.key !== "Tab") return;

      const focusable = getFocusableElements();
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const activeInside = drawerRef.current?.contains(active);

      if (event.shiftKey && (!activeInside || active === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (!activeInside || active === last)) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:outline-none"
      >
        Skip to main content
      </a>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-sidebar-border bg-sidebar lg:flex lg:flex-col">
        <SidebarContent />
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-64">
        <Topbar
          currentLabel={currentItem?.label ?? "Console"}
          onOpenMenu={() => setMobileMenuPath(pathname)}
        />

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 sm:px-6 lg:px-8"
        >
          {children}
        </main>

        <footer className="no-print mx-auto flex w-full max-w-[1280px] flex-col gap-2 border-t border-border px-4 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            DocuProof · Zero-Bytes
          </p>
          <p>Document authenticity and verification console</p>
        </footer>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            aria-label="Close navigation"
            onClick={closeMobileMenu}
          />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="animate-fade-in absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-sidebar-border bg-sidebar shadow-lg"
          >
            <button
              type="button"
              autoFocus
              onClick={closeMobileMenu}
              className="absolute right-3 top-4 z-10 rounded-lg p-2 text-sidebar-muted transition-colors hover:bg-sidebar-2 hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <SidebarContent onNavigate={closeMobileMenu} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Topbar({
  currentLabel,
  onOpenMenu,
}: {
  currentLabel: string;
  onOpenMenu: () => void;
}) {
  const { demoMode } = useDemoMode();

  return (
    <header className="no-print sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMenu}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-muted transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <nav
            aria-label="Breadcrumb"
            className="hidden min-w-0 items-center gap-2 text-xs sm:flex"
          >
            <Link
              href="/console"
              className="text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:rounded"
            >
              Console
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-muted-2" aria-hidden="true" />
            <span className="truncate font-medium text-foreground">
              {currentLabel}
            </span>
          </nav>

          <span className="truncate text-sm font-semibold text-foreground sm:hidden">
            {currentLabel}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {demoMode ? (
            <Badge
              variant="warning"
              title="Demo mode is enabled via the user menu"
            >
              Demo data
            </Badge>
          ) : null}

          <SystemStatusPopover />

          <span
            className="hidden h-6 w-px bg-border sm:block"
            aria-hidden="true"
          />

          <UserMenu />
        </div>
      </div>
    </header>
  );
}

function SystemStatusPopover() {
  const { status, data, error, isRefreshing, lastCheckedAt, refresh } =
    useApiHealth();
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const tone =
    status === "online" ? "success" : status === "offline" ? "danger" : "info";

  const label =
    status === "online"
      ? "System online"
      : status === "offline"
        ? "System offline"
        : "Checking system";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:border-border-strong hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2"
      >
        <StatusDot
          tone={tone}
          pulse={status === "loading" || isRefreshing}
        />
        <span className="hidden sm:inline">{label}</span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 text-muted transition-transform",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="System status details"
          className="absolute right-0 mt-2 w-80 rounded-2xl border border-border bg-surface p-4 shadow-[0_10px_30px_-10px_rgba(15,23,42,0.16)]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <StatusDot
                tone={tone}
                pulse={status === "loading" || isRefreshing}
              />
              <span className="text-sm font-semibold text-foreground">
                {label}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-2 px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:opacity-50"
            >
              <RefreshCw
                className={cn("h-3 w-3", isRefreshing && "animate-spin")}
                aria-hidden="true"
              />
              Refresh
            </button>
          </div>

          <dl className="mt-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">API health</dt>
              <dd className="inline-flex items-center gap-1.5 font-medium text-foreground">
                {status === "online" ? (
                  <CircleCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <CircleAlert className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                )}
                {status === "online" && data
                  ? `${data.status.toUpperCase()} (v${data.version})`
                  : status === "offline"
                    ? "Unreachable"
                    : "Checking…"}
              </dd>
            </div>

            <div className="flex items-start justify-between gap-3">
              <dt className="shrink-0 text-muted">Endpoint</dt>
              <dd
                className="truncate font-mono text-[11px] text-foreground"
                title={API_BASE_URL}
              >
                {truncateMiddle(API_BASE_URL, 30)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">OCR engine</dt>
              <dd className="font-mono text-[11px] text-foreground tabular-nums">
                {status === "online" && data
                  ? data.checks.tesseract_available
                    ? `Tesseract ${data.checks.tesseract_version}`
                    : "Unavailable"
                  : "—"}
              </dd>
            </div>

            <div className="flex items-start justify-between gap-3">
              <dt className="shrink-0 text-muted">Signing key ID</dt>
              <dd
                className="truncate font-mono text-[11px] text-foreground"
                title={data?.checks.active_key_id}
              >
                {status === "online" && data?.checks.active_key_id
                  ? truncateMiddle(data.checks.active_key_id, 24)
                  : "—"}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border pt-2.5">
              <dt className="text-muted">Last checked</dt>
              <dd className="text-[11px] text-muted tabular-nums">
                {lastCheckedAt ? formatDateTime(lastCheckedAt) : "Not yet"}
              </dd>
            </div>
          </dl>

          {status === "offline" && error ? (
            <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] leading-relaxed text-rose-800">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const { demoMode, toggleDemoMode } = useDemoMode();
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const displayName = user?.full_name ?? "Signed-in user";
  const roleLabel = user?.role === "issuer" ? "Issuer" : "Verifier";
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "DP";

  React.useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full border border-border bg-surface py-1 pl-1 pr-2 transition-colors hover:border-border-strong hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 sm:pr-3"
        aria-label={`User menu for ${displayName}`}
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sidebar text-xs font-semibold text-sidebar-foreground">
          {initials}
        </span>
        <span className="hidden min-w-0 text-left xl:block">
          <span className="block truncate text-xs font-semibold text-foreground">
            {displayName}
          </span>
        </span>
        <Badge
          variant={user?.role === "issuer" ? "brand" : "info"}
          className="hidden sm:inline-flex"
        >
          {roleLabel}
        </Badge>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 text-muted transition-transform",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="User menu"
          className="absolute right-0 mt-2 w-64 rounded-2xl border border-border bg-surface p-2 shadow-[0_10px_30px_-10px_rgba(15,23,42,0.16)]"
        >
          <div className="border-b border-border px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-foreground">
              {displayName}
            </p>
            <p className="truncate text-xs text-muted">
              {roleLabel}
              {user?.institution_name ? ` · ${user.institution_name}` : ""}
            </p>
          </div>

          <div className="py-1.5">
            <button
              type="button"
              role="switch"
              aria-checked={demoMode}
              onClick={toggleDemoMode}
              className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <span>Demo data</span>
              <span
                aria-hidden="true"
                className={cn(
                  "inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors",
                  demoMode ? "bg-primary" : "bg-slate-300",
                )}
              >
                <span
                  className={cn(
                    "h-4 w-4 rounded-full bg-white shadow-sm transition-transform",
                    demoMode ? "translate-x-4" : "translate-x-0",
                  )}
                />
              </span>
            </button>

            <Link
              href="/console/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="mt-0.5 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-foreground transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <Settings className="h-4 w-4 text-muted" aria-hidden="true" />
              <span>Settings</span>
            </Link>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                void logout();
              }}
              className="mt-0.5 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-rose-700 transition-colors hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Log out</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
