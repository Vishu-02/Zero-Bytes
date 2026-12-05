"use client";

import * as React from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

import { Logo } from "@/components/landing/logo";
import { ThemeToggle } from "@/components/landing/theme-toggle";
import { a11y, nav, site } from "@/content/landing";
import { cn } from "@/lib/utils";

const linkClass =
  "rounded-lg px-3 py-2 text-[13px] font-medium text-slate-300 transition-colors hover:bg-white/[0.05] hover:text-white";

export function LandingNav() {
  const [open, setOpen] = React.useState(false);
  const menuButtonRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    const firstLink = panelRef.current?.querySelector<HTMLElement>("a, button");
    firstLink?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#060b18]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo name={site.name} team={site.team} variant="dark" />

        <nav
          aria-label={a11y.primaryNav}
          className="hidden items-center gap-0.5 lg:flex"
        >
          {nav.links.map((link) => (
            <a key={link.href} href={link.href} className={linkClass}>
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <ThemeToggle />
          <span aria-hidden="true" className="mx-1 h-5 w-px bg-white/10" />
          <Link
            href={nav.signIn.href}
            className="inline-flex h-9 items-center rounded-lg px-3 text-[13px] font-medium text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            {nav.signIn.label}
          </Link>
          <Link
            href={nav.demo.href}
            className="inline-flex h-9 items-center rounded-lg bg-cyan-300 px-4 text-[13px] font-semibold text-[#04121a] shadow-[0_10px_30px_-14px_rgba(34,211,238,0.9)] transition-colors hover:bg-cyan-200"
          >
            {nav.demo.label}
          </Link>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <ThemeToggle />
          <button
            ref={menuButtonRef}
            type="button"
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-label={open ? a11y.closeMenu : a11y.openMenu}
            onClick={() => setOpen((value) => !value)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-200 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            {open ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <div
        id="mobile-navigation"
        ref={panelRef}
        aria-label={a11y.mobileNav}
        className={cn(
          "border-t border-white/10 bg-[#060b18] lg:hidden",
          open ? "block animate-fade-in" : "hidden",
        )}
      >
        <nav aria-label={a11y.mobileNav} className="px-4 pb-5 pt-3 sm:px-6">
          <ul className="space-y-1">
            {nav.links.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid gap-2 border-t border-white/10 pt-4">
            <Link
              href={nav.signIn.href}
              onClick={() => setOpen(false)}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-white/15 text-sm font-medium text-slate-100 transition-colors hover:bg-white/[0.06]"
            >
              {nav.signIn.label}
            </Link>
            <Link
              href={nav.demo.href}
              onClick={() => setOpen(false)}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-cyan-300 text-sm font-semibold text-[#04121a] transition-colors hover:bg-cyan-200"
            >
              {nav.demo.label}
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
