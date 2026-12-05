"use client";

import { CircleAlert, CircleCheck, RefreshCw, Server } from "lucide-react";

import { useApiHealth } from "@/components/providers/api-health-provider";
import { Alert } from "@/components/ui/alert";
import { Badge, StatusDot } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { API_BASE_URL } from "@/lib/api";
import { cn, formatDateTime, truncateMiddle } from "@/lib/utils";

export function ApiStatusCard({ className }: { className?: string }) {
  const { status, data, error, isRefreshing, lastCheckedAt, refresh } =
    useApiHealth();

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        title="Backend connection"
        description="Live health check against the FastAPI service."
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
              className={cn("h-4 w-4", isRefreshing && "animate-spin")}
              aria-hidden="true"
            />
          </Button>
        }
      />
      <CardContent className="flex flex-1 flex-col gap-4">
        <div className="rounded-xl border border-border bg-surface-2/50 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-2">
              <Server className="h-3.5 w-3.5" aria-hidden="true" />
              Endpoint
            </span>
            <Badge
              variant={
                status === "online"
                  ? "success"
                  : status === "offline"
                    ? "danger"
                    : "info"
              }
            >
              <StatusDot
                tone={
                  status === "online"
                    ? "success"
                    : status === "offline"
                      ? "danger"
                      : "info"
                }
                pulse={status === "loading" || isRefreshing}
              />
              {status === "online"
                ? "Online"
                : status === "offline"
                  ? "Offline"
                  : "Checking"}
            </Badge>
          </div>
          <p
            className="mt-2 break-all font-mono text-[11px] text-muted"
            title={API_BASE_URL}
          >
            {API_BASE_URL}
          </p>
          <p className="mt-1 font-mono text-[10px] text-muted-2">
            GET {truncateMiddle(`${API_BASE_URL}/health`, 54)}
          </p>
        </div>

        {status === "loading" ? (
          <div className="space-y-2.5" aria-busy="true" aria-live="polite">
            <span className="sr-only">Checking backend health</span>
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        ) : null}

        {status === "offline" ? (
          <Alert variant="error" title="Backend unreachable">
            <p>{error}</p>
            <p className="mt-2 text-[11px] text-muted-2">
              Start the FastAPI server with{" "}
              <code className="rounded bg-background/70 px-1 py-0.5 font-mono text-[10px] text-foreground">
                uvicorn app.main:app --reload --port 8000
              </code>
              .
            </p>
          </Alert>
        ) : null}

        {status === "online" && data ? (
          <div className="space-y-2.5">
            <CheckRow
              label="Tesseract OCR"
              value={
                data.checks.tesseract_available
                  ? data.checks.tesseract_version || "Available"
                  : "Unavailable"
              }
              ok={data.checks.tesseract_available}
            />
            <CheckRow
              label="Signing key"
              value={data.checks.signing_key_loaded ? "Loaded" : "Not loaded"}
              ok={data.checks.signing_key_loaded}
            />
            <div className="rounded-xl border border-border bg-surface-2/40 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted-2">
                Active key ID
              </p>
              <p className="mt-1 break-all font-mono text-[11px] text-foreground">
                {data.checks.active_key_id || "Not reported"}
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1 text-[10px] text-muted-2">
              <span>Service {data.service}</span>
              <span>v{data.version}</span>
            </div>
          </div>
        ) : null}

        {lastCheckedAt ? (
          <p className="mt-auto text-[10px] text-muted-2">
            Last checked {formatDateTime(lastCheckedAt)}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function CheckRow({
  label,
  value,
  ok,
}: {
  label: string;
  value: string;
  ok: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2/40 px-3 py-2.5">
      <span className="text-xs text-muted">{label}</span>
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-foreground">
        {ok ? (
          <CircleCheck
            className="h-3.5 w-3.5 text-emerald-400"
            aria-hidden="true"
          />
        ) : (
          <CircleAlert
            className="h-3.5 w-3.5 text-rose-400"
            aria-hidden="true"
          />
        )}
        {value}
      </span>
    </div>
  );
}
