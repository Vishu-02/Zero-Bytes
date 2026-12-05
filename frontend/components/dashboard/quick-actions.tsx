import Link from "next/link";
import { ArrowUpRight, FilePlus2, ScanSearch } from "lucide-react";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const actions = [
  {
    href: "/issue",
    title: "Issue New Certificate",
    description:
      "Create a structured academic record and request a signed PDF.",
    icon: FilePlus2,
    primary: true,
  },
  {
    href: "/verify",
    title: "Verify Existing Document",
    description:
      "Upload a certificate for signature, OCR, and forensic comparison.",
    icon: ScanSearch,
    primary: false,
  },
];

export function QuickActions({ className }: { className?: string }) {
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        title="Quick actions"
        description="Start the most common trust workflows."
      />
      <CardContent className="flex flex-1 flex-col gap-3">
        {actions.map((action) => {
          const Icon = action.icon;

          return (
            <Link
              key={action.href}
              href={action.href}
              className={cn(
                "group flex items-center gap-3 rounded-xl border p-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                action.primary
                  ? "border-primary/20 bg-primary/[0.05] hover:border-primary/35 hover:bg-primary/[0.08]"
                  : "border-border bg-surface-2/70 hover:border-border-strong hover:bg-surface-2",
              )}
            >
              <span
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border",
                  action.primary
                    ? "border-primary/15 bg-primary/[0.08] text-primary"
                    : "border-border bg-surface text-muted group-hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">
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
