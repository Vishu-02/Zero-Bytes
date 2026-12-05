"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronRight,
  Menu,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";

import { SidebarContent } from "@/components/layout/sidebar";
import { useApiHealth } from "@/components/providers/api-health-provider";
import { Badge, StatusDot } from "@/components/ui/badge";
import { getCurrentNavItem } from "@/lib/navigation";
import { DEMO_USER } from "@/lib/mock-dashboard";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // Track which route the drawer was opened on. A route change closes it
  // automatically without synchronously setting state inside an effect.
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

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 border-r border-sidebar-border bg-sidebar lg:flex lg:flex-col">
        <SidebarContent />
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-72">
        <Topbar
          currentLabel={currentItem?.label ?? "Console"}
          onOpenMenu={() => setMobileMenuPath(pathname)}
        />

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-7 sm:px-6 lg:px-8 lg:py-9"
        >
          {children}
        </main>

        <footer className="no-print mx-auto flex w-full max-w-[1440px] flex-col gap-2 border-t border-border px-4 py-5 text-[11px] text-muted-2 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="inline-flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            DocuProof · Zero-Bytes
          </p>
          <p>Frontend foundation · API contract v1 (proposed)</p>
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
            className="animate-fade-in absolute inset-y-0 left-0 flex w-80 max-w-[85vw] flex-col border-r border-sidebar-border bg-sidebar shadow-2xl"
          >
            <button
              type="button"
              autoFocus
              onClick={closeMobileMenu}
              className="absolute right-3 top-4 z-10 rounded-lg p-2 text-sidebar-muted transition-colors hover:bg-sidebar-2 hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60"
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
  const { status, isRefreshing, refresh } = useApiHealth();

  const tone =
    status === "online" ? "success" : status === "offline" ? "danger" : "info";

  const label =
    status === "online"
      ? "API online"
      : status === "offline"
        ? "API offline"
        : "Checking API";

  return (
    <header className="no-print sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMenu}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-muted transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="hidden min-w-0 items-center gap-2 text-xs sm:flex">
            <Link
              href="/"
              className="text-muted-2 transition-colors hover:text-foreground"
            >
              Console
            </Link>
            <ChevronRight className="h-3 w-3 text-muted-2" aria-hidden="true" />
            <span className="truncate font-medium text-foreground">
              {currentLabel}
            </span>
          </div>

          <span className="truncate text-sm font-semibold text-foreground sm:hidden">
            {currentLabel}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Badge
            variant="neutral"
            className="hidden lg:inline-flex"
            title="Local development environment"
          >
            <span
              className="h-1.5 w-1.5 rounded-full bg-slate-400"
              aria-hidden="true"
            />
            Local
          </Badge>

          <button
            type="button"
            onClick={() => void refresh()}
            className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            aria-label={`${label}. Refresh backend health.`}
            title="Refresh backend health"
          >
            <Badge
              variant={tone}
              className={cn(
                "gap-1.5 px-2.5 py-1 transition-colors",
                isRefreshing && "opacity-80",
              )}
            >
              <StatusDot
                tone={tone}
                pulse={status === "loading" || isRefreshing}
              />
              <span className="lg:hidden">API</span>
              <span className="hidden lg:inline">{label}</span>
              <RefreshCw
                className={cn(
                  "h-3 w-3 opacity-70",
                  isRefreshing && "animate-spin",
                )}
                aria-hidden="true"
              />
            </Badge>
          </button>

          <span
            className="hidden h-6 w-px bg-border sm:block"
            aria-hidden="true"
          />

          <Link
            href="/settings"
            className="group flex items-center gap-2 rounded-full border border-border bg-surface py-1 pl-1 pr-1 transition-colors hover:border-border-strong hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:pr-3"
            aria-label={`Demo profile: ${DEMO_USER.name}, ${DEMO_USER.role}. Open settings.`}
            title="Demo profile — open settings"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sidebar text-[11px] font-semibold text-sidebar-foreground">
              {DEMO_USER.initials}
            </span>
            <span className="hidden min-w-0 text-left xl:block">
              <span className="block truncate text-xs font-semibold text-foreground">
                {DEMO_USER.name}
              </span>
              <span className="block truncate text-[10px] text-muted-2">
                {DEMO_USER.role}
              </span>
            </span>
            <Badge variant="neutral" className="hidden xl:inline-flex">
              Demo
            </Badge>
          </Link>
        </div>
      </div>
    </header>
  );
}
