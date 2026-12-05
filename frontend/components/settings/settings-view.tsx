"use client";

import * as React from "react";
import Link from "next/link";
import {
  CircleAlert,
  CircleCheck,
  Database,
  RefreshCw,
  Server,
  Trash2,
  UserRound,
} from "lucide-react";

import { useApiHealth } from "@/components/providers/api-health-provider";
import { Alert } from "@/components/ui/alert";
import { Badge, StatusDot } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { API_BASE_URL } from "@/lib/api";
import { DEMO_USER } from "@/lib/mock-dashboard";
import { formatDateTime } from "@/lib/utils";
import {
  clearVerificationResult,
  loadVerificationResult,
  type StoredVerification,
} from "@/lib/verification-store";

export function SettingsView() {
  const { status, isRefreshing, refresh } = useApiHealth();
  const [stored, setStored] = React.useState<StoredVerification | null>(null);
  const [checked, setChecked] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);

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

  const apiTone =
    status === "online" ? "success" : status === "offline" ? "danger" : "info";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Review the demo workspace profile, backend connection, and session-only verification state. Account and notification preferences require an authentication and settings API."
        meta={
          <Badge variant="neutral" className="w-fit">
            Demo profile
          </Badge>
        }
        actions={
          <Link
            href="/verify"
            className={buttonVariants({ variant: "secondary", size: "md" })}
          >
            Open verifier
          </Link>
        }
      />

      <Alert variant="info" title="Settings are not persisted yet">
        The proposed contract has no account, workspace, or preference endpoint.
        Profile values below are clearly labelled demo data. Only the
        session-result control performs a real local action.
      </Alert>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Workspace profile"
            description="Illustrative identity for UI development."
            action={<Badge variant="warning">Demo data</Badge>}
          />
          <CardContent className="space-y-5">
            <div className="flex items-center gap-4">
              <span
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sidebar text-lg font-semibold text-sidebar-foreground"
                aria-hidden="true"
              >
                {DEMO_USER.initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-foreground">
                  {DEMO_USER.name}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted-2">
                  {DEMO_USER.role}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-muted-2">
                  {DEMO_USER.institution}
                </p>
              </div>
            </div>

            <dl className="grid gap-3 rounded-xl border border-border bg-surface-2 p-4 sm:grid-cols-2">
              <Detail label="Email" value={DEMO_USER.email} />
              <Detail label="Role" value={DEMO_USER.role} />
              <Detail label="Institution" value={DEMO_USER.institution} />
              <Detail label="Account source" value="Demo profile" />
            </dl>

            <p className="inline-flex items-start gap-2 text-[11px] leading-relaxed text-muted-2">
              <UserRound
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              Profile editing will be enabled once authentication and account
              endpoints are agreed. No profile changes are saved.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Backend connection"
            description="Live health check for the configured FastAPI service."
            action={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => void refresh()}
                disabled={isRefreshing}
                aria-label="Refresh backend health"
                title="Refresh backend health"
              >
                <RefreshCw
                  className={isRefreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"}
                  aria-hidden="true"
                />
              </Button>
            }
          />
          <CardContent className="space-y-4">
            <div className="rounded-xl border border-border bg-surface-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-2">
                  <Server className="h-3.5 w-3.5" aria-hidden="true" />
                  API base URL
                </span>
                <Badge variant={apiTone}>
                  <StatusDot
                    tone={apiTone}
                    pulse={status === "loading" || isRefreshing}
                  />
                  {status === "online"
                    ? "Online"
                    : status === "offline"
                      ? "Offline"
                      : "Checking"}
                </Badge>
              </div>
              <p className="mt-2 break-all font-mono text-[11px] text-foreground">
                {API_BASE_URL}
              </p>
              <p className="mt-2 text-[11px] leading-relaxed text-muted-2">
                Configured through{" "}
                <code className="font-mono text-foreground">
                  NEXT_PUBLIC_API_BASE_URL
                </code>
                . Changing it requires a restart or rebuild.
              </p>
            </div>

            <div className="space-y-2.5">
              <ReadinessRow
                ok
                label="Contract-aligned API client"
                value="lib/api.ts"
              />
              <ReadinessRow
                ok
                label="Health endpoint"
                value="GET /health"
              />
              <ReadinessRow
                ok={false}
                label="Account / settings API"
                value="Not in contract"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader
            title="Session data"
            description="The latest real verification result is stored only in this browser session."
            action={<Badge variant="neutral">Session-only</Badge>}
          />
          <CardContent className="space-y-4">
            {notice ? (
              <Alert variant="success" title="Session updated">
                {notice}
              </Alert>
            ) : null}

            {!checked ? (
              <p className="text-sm text-muted">Checking this session…</p>
            ) : stored ? (
              <div className="rounded-xl border border-border bg-surface-2 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="success">Result available</Badge>
                  <span className="font-mono text-[10px] text-muted-2">
                    {stored.result.verification_id}
                  </span>
                </div>
                <dl className="mt-3 grid gap-3 sm:grid-cols-3">
                  <Detail label="File" value={stored.fileName ?? "Not recorded"} />
                  <Detail label="Saved" value={formatDateTime(stored.savedAt)} />
                  <Detail
                    label="Overall status"
                    value={stored.result.overall_status.replaceAll("_", " ")}
                  />
                </dl>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href="/verify/results"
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
              <div className="rounded-xl border border-border bg-surface-2 p-4">
                <p className="text-sm text-muted">
                  No verification result is stored in this browser session.
                </p>
                <p className="mt-1 text-[11px] text-muted-2">
                  Verify a document to populate the results page.
                </p>
              </div>
            )}

            <div className="flex items-start gap-2.5 text-[11px] leading-relaxed text-muted-2">
              <Database
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              There is no result-retrieval or audit-history endpoint in the
              proposed contract. Clearing this session does not delete backend
              data because no persisted result exists in the frontend.
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader
            title="Phase 3 readiness"
            description="Known integration dependencies for persistent settings and account management."
          />
          <CardContent>
            <ul className="grid gap-3 sm:grid-cols-2">
              <ReadinessItem
                ok
                title="Frontend session controls"
                description="Clearing the latest result is implemented and local-only."
              />
              <ReadinessItem
                ok
                title="API base URL configuration"
                description="Environment-driven and documented for deployment."
              />
              <ReadinessItem
                ok={false}
                title="Authentication"
                description="No login, token, or role model exists in the proposed contract."
              />
              <ReadinessItem
                ok={false}
                title="Preference persistence"
                description="Requires a settings endpoint or an agreed local-storage policy."
              />
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted-2">
        {label}
      </dt>
      <dd className="mt-1 break-words text-[11px] text-foreground">{value}</dd>
    </div>
  );
}

function ReadinessRow({
  ok,
  label,
  value,
}: {
  ok: boolean;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-2.5">
      <span className="text-xs text-muted">{label}</span>
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-foreground">
        {ok ? (
          <CircleCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
        ) : (
          <CircleAlert className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
        )}
        {value}
      </span>
    </div>
  );
}

function ReadinessItem({
  ok,
  title,
  description,
}: {
  ok: boolean;
  title: string;
  description: string;
}) {
  return (
    <li className="flex items-start gap-2.5 rounded-xl border border-border bg-surface-2 p-3.5">
      {ok ? (
        <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
      ) : (
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
      )}
      <div>
        <p className="text-xs font-medium text-foreground">{title}</p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-2">
          {description}
        </p>
      </div>
    </li>
  );
}
