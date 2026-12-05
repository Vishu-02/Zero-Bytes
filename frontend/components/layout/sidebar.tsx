"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Brand } from "@/components/layout/brand";
import { useAuth } from "@/components/providers/auth-provider";
import { isNavItemActive, NAV_GROUPS } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function SidebarContent({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();
  const { user } = useAuth();

  return (
    <div className={cn("flex h-full flex-col", className)}>
      <div className="px-5 pb-5 pt-6">
        <Brand variant="dark" />
      </div>

      <nav
        aria-label="Primary navigation"
        className="flex-1 space-y-6 overflow-y-auto px-3 pb-6"
      >
        {NAV_GROUPS.map(({ group, items }) => {
          const visibleItems = items.filter(
            (item) => !item.roles || (user && item.roles.includes(user.role)),
          );
          if (visibleItems.length === 0) return null;

          return (
            <div key={group}>
              <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-sidebar-muted">
                {group}
              </p>
              <ul className="mt-2 space-y-1">
                {visibleItems.map((item) => {
                  const active = isNavItemActive(pathname, item);
                  const Icon = item.icon;

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group flex h-10 items-center gap-3 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70",
                          active
                            ? "border-cyan-400/20 bg-cyan-400/10 text-sidebar-foreground"
                            : "border-transparent text-sidebar-muted hover:border-sidebar-border hover:bg-sidebar-2 hover:text-sidebar-foreground",
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0 transition-colors",
                            active
                              ? "text-cyan-300"
                              : "text-sidebar-muted group-hover:text-sidebar-foreground",
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
    </div>
  );
}
