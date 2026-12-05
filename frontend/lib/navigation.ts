import {
  FileCheck2,
  FilePlus2,
  LayoutDashboard,
  ScanSearch,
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
    description: "Verification overview",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    href: "/issue",
    label: "Issue certificate",
    description: "Sign a new document",
    icon: FilePlus2,
  },
  {
    href: "/verify",
    label: "Verify document",
    description: "Upload and inspect",
    icon: ScanSearch,
    exact: true,
  },
  {
    href: "/verify/results",
    label: "Verification results",
    description: "Forensic report",
    icon: FileCheck2,
  },
];

export function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function getCurrentNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => isNavItemActive(pathname, item));
}
