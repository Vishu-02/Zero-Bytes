import {
  FilePlus2,
  History,
  LayoutDashboard,
  LayoutTemplate,
  ScanSearch,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  exact?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Dashboard",
    description: "Trust operations overview",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    href: "/templates",
    label: "Certificate Templates",
    description: "Choose A4 certificate layout",
    icon: LayoutTemplate,
  },
  {
    href: "/issue",
    label: "Issue Certificate",
    description: "Sign a new document",
    icon: FilePlus2,
  },
  {
    href: "/verify",
    label: "Verify Document",
    description: "Upload and inspect",
    icon: ScanSearch,
  },
  {
    href: "/history",
    label: "Verification History",
    description: "Review demo audit records",
    icon: History,
  },
  {
    href: "/settings",
    label: "Settings",
    description: "Workspace and session",
    icon: Settings,
  },
];

export function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function getCurrentNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => isNavItemActive(pathname, item));
}
