import {
  FilePlus2,
  History,
  LayoutDashboard,
  LayoutTemplate,
  ScanSearch,
  Settings,
  type LucideIcon,
} from "lucide-react";

import type { UserRole } from "@/lib/contracts";

export type NavGroup = "Workspace" | "Admin";

export interface NavItem {
  href: string;
  label: string;
  group: NavGroup;
  icon: LucideIcon;
  exact?: boolean;
  roles?: UserRole[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/console",
    label: "Dashboard",
    group: "Workspace",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    href: "/console/templates",
    label: "Certificate Templates",
    group: "Workspace",
    icon: LayoutTemplate,
    roles: ["issuer"],
  },
  {
    href: "/console/issue",
    label: "Issue Certificate",
    group: "Workspace",
    icon: FilePlus2,
    roles: ["issuer"],
  },
  {
    href: "/console/verify",
    label: "Verify Document",
    group: "Workspace",
    icon: ScanSearch,
    roles: ["verifier"],
  },
  {
    href: "/console/history",
    label: "Verification History",
    group: "Workspace",
    icon: History,
  },
  {
    href: "/console/settings",
    label: "Settings",
    group: "Admin",
    icon: Settings,
  },
];

export const NAV_GROUPS: { group: NavGroup; items: NavItem[] }[] = [
  {
    group: "Workspace",
    items: NAV_ITEMS.filter((item) => item.group === "Workspace"),
  },
  {
    group: "Admin",
    items: NAV_ITEMS.filter((item) => item.group === "Admin"),
  },
];

export function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function getCurrentNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => isNavItemActive(pathname, item));
}
