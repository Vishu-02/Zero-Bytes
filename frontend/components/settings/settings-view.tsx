"use client";

import * as React from "react";
import Link from "next/link";
import { Database, LogOut, Trash2, UserRound } from "lucide-react";

import { useAuth } from "@/components/providers/auth-provider";
import { useDemoMode } from "@/components/providers/demo-mode-provider";
import { Alert } from "@/components/ui/alert";
import { StatusBadge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { overallStatusMeta } from "@/lib/status";
import { cn, formatDateTime } from "@/lib/utils";
import {
  clearVerificationResult,
  loadVerificationResult,
  type StoredVerification,
} from "@/lib/verification-store";

/**
 * Developer note: Workspace profile and demo-mode state are local until
 * authentication and user-preference endpoints are added to the API contract.
 */
export function SettingsView() {
  const { user, logout } = useAuth();
  const { demoMode, toggleDemoMode } = useDemoMode();
  const [stored, setStored] = React.useState<StoredVerification | null>(null);
  const [checked, setChecked] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);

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
    const timeout = window.setTimeout(() => {
      setStored(loadVerificationResult());
      setChecked(true);
    }, 0);

    return () => window.clearTimeout(timeout);
  }, []);

  function handleClearSession() {
    const confirmed = window.confirm(
      "Clear the last verification result from this browser session?",
    );
    if (!confirmed) return;

    clearVerificationResult();
    setStored(null);
    setNotice("The session result was cleared from this browser.");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Settings"
        description="Manage your workspace profile, demo data preference, and browser-session verification state."
        actions={
          <div className="flex items-center gap-2">
            <Link
              href={user?.role === "issuer" ? "/console/issue" : "/console/verify"}
              className={buttonVariants({ variant: "secondary", size: "md" })}
            >
              {user?.role === "issuer" ? "Open issuer" : "Open verifier"}
            </Link>
            <Button
              type="button"
              variant="danger"
              size="md"
              onClick={() => void logout()}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Log out
            </Button>
          </div>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Account profile"
            description="Authenticated role and institution details from server profile."
          />
          <CardContent className="space-y-5">
            <div className="flex items-center gap-4">
              <span
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sidebar text-lg font-semibold text-sidebar-foreground"
                aria-hidden="true"
              >
                {initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-foreground">
                  {displayName}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted">
                  {roleLabel}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted">
                  {user?.institution_name ?? "Independent Verifier"}
                </p>
              </div>
            </div>

            <dl className="grid gap-3 rounded-xl border border-border bg-surface-2 p-4 sm:grid-cols-2">
              <Detail label="Email" value={user?.email ?? "—"} />
              <Detail label="Role" value={roleLabel} />
              <Detail
                label="Institution"
                value={user?.institution_name ?? "None"}
              />
              <Detail
                label="Institution ID"
                value={user?.institution_id ?? "—"}
              />
            </dl>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface-2 p-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">Demo data</p>
                <p className="mt-0.5 text-xs text-muted">
                  Populate dashboard metrics and verification history with sample
                  records.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={demoMode}
                aria-label="Toggle demo data"
                onClick={toggleDemoMode}
                className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-flex h-6 w-11 items-center rounded-full p-0.5 transition-colors",
                    demoMode ? "bg-primary" : "bg-slate-300",
                  )}
                >
                  <span
                    className={cn(
                      "h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
                      demoMode ? "translate-x-5" : "translate-x-0",
                    )}
                  />
                </span>
              </button>
            </div>

            <p className="inline-flex items-start gap-2 text-xs leading-relaxed text-muted">
              <UserRound
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              Check the system status indicator in the top bar for live API
              health, OCR engine, and signing key details.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Session verification state"
            description="Latest verification report cached in this browser session."
          />
          <CardContent className="space-y-4">
            {notice ? (
              <Alert variant="success" title="Session updated">
                {notice}
              </Alert>
            ) : null}

            {!checked ? (
              <div className="space-y-3" aria-busy="true">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : stored ? (
              <div className="rounded-xl border border-border bg-surface-2 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const meta = overallStatusMeta(stored.result.overall_status);
                    return (
                      <StatusBadge tone={meta.tone} icon={meta.icon}>
                        {meta.reason
                          ? `${meta.label} · ${meta.reason}`
                          : meta.label}
                      </StatusBadge>
                    );
                  })()}
                  <span className="font-mono text-xs text-muted">
                    {stored.result.verification_id}
                  </span>
                </div>
                <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Detail
                    label="File"
                    value={stored.fileName ?? "Not recorded"}
                  />
                  <Detail label="Saved" value={formatDateTime(stored.savedAt)} />
                </dl>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href="/console/verify/results"
                    className={buttonVariants({
                      variant: "secondary",
                      size: "sm",
                    })}
                  >
                    Open result
                  </Link>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={handleClearSession}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear session result
                  </Button>
                </div>
              </div>
            ) : (
              <EmptyState
                icon={Database}
                title="No session result stored"
                description="Verify a document to inspect its cryptographic and forensic report here."
                action={
                  <Link
                    href="/console/verify"
                    className={buttonVariants({
                      variant: "primary",
                      size: "sm",
                    })}
                  >
                    Verify document
                  </Link>
                }
                className="py-8"
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="mt-1 break-words text-xs text-foreground">{value}</dd>
    </div>
  );
}
