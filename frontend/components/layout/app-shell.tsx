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
    <div className="min-h-screen">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:outline-none"
      >
        Skip to main content
      </a>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 border-r border-border bg-background/70 backdrop-blur-xl lg:flex lg:flex-col">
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

        <footer className="no-print mx-auto flex w-full max-w-[1440px] flex-col gap-2 border-t border-border/60 px-4 py-5 text-[11px] text-muted-2 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="inline-flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 text-primary/70" aria-hidden="true" />
            DocuProof · Zero-Bytes
          </p>
          <p>Frontend foundation · API contract v1 (proposed)</p>
        </footer>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            aria-label="Close navigation"
            onClick={closeMobileMenu}
          />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="animate-fade-in absolute inset-y-0 left-0 flex w-80 max-w-[85vw] flex-col border-r border-border bg-background shadow-2xl"
          >
            <button
              type="button"
              autoFocus
              onClick={closeMobileMenu}
              className="absolute right-3 top-4 z-10 rounded-lg p-2 text-muted transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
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
    <header className="no-print sticky top-0 z-30 border-b border-border/80 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMenu}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-2 text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 lg:hidden"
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

        <div className="flex shrink-0 items-center gap-2">
          <Badge
            variant="neutral"
            className="hidden md:inline-flex"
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
            className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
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
              <span className="sm:hidden">API</span>
              <span className="hidden sm:inline">{label}</span>
              <RefreshCw
                className={cn(
                  "h-3 w-3 opacity-70",
                  isRefreshing && "animate-spin",
                )}
                aria-hidden="true"
              />
            </Badge>
          </button>
        </div>
      </div>
    </header>
  );
}
