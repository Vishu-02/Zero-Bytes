import Link from "next/link";
import { ArrowUpRight, FileCheck2, FilePlus2, ScanSearch } from "lucide-react";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const actions = [
  {
    href: "/verify",
    title: "Verify a document",
    description: "Upload a certificate for signature, OCR, and forensic checks.",
    icon: ScanSearch,
    primary: true,
  },
  {
    href: "/issue",
    title: "Issue a certificate",
    description: "Create a structured record and request a signed PDF.",
    icon: FilePlus2,
    primary: false,
  },
  {
    href: "/verify/results",
    title: "Open latest report",
    description: "Review the last verification result from this session.",
    icon: FileCheck2,
    primary: false,
  },
];

export function QuickActions({ className }: { className?: string }) {
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        title="Quick actions"
        description="Jump straight into the verification workflow."
      />
      <CardContent className="flex flex-1 flex-col gap-2.5">
        {actions.map((action) => {
          const Icon = action.icon;

          return (
            <Link
              key={action.href}
              href={action.href}
              className={cn(
                "group flex items-center gap-3 rounded-xl border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60",
                action.primary
                  ? "border-primary/25 bg-primary/[0.07] hover:border-primary/40 hover:bg-primary/10"
                  : "border-border bg-surface-2/50 hover:border-border-strong hover:bg-surface-2",
              )}
            >
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
                  action.primary
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-surface-3/60 text-muted group-hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground">
                  {action.title}
                </span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-2">
                  {action.description}
                </span>
              </span>
              <ArrowUpRight
                className="h-4 w-4 shrink-0 text-muted-2 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
                aria-hidden="true"
              />
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
