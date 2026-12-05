"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, History, Search, SearchX } from "lucide-react";

import { useDemoMode } from "@/components/providers/demo-mode-provider";
import { StatusBadge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DASHBOARD_DEMO_ACTIVITY,
  type DemoActivityItem,
} from "@/lib/mock-dashboard";
import {
  overallStatusMeta,
  UNIFIED_STATUS_META,
  type UnifiedStatusKey,
} from "@/lib/status";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | UnifiedStatusKey;

const FILTER_OPTIONS: UnifiedStatusKey[] = [
  "authentic",
  "tampered",
  "unverifiable",
  "needs_review",
];

export function HistoryTable() {
  const { demoMode, isHydrated } = useDemoMode();
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all");
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  const sourceRows = React.useMemo(
    () => (demoMode ? DASHBOARD_DEMO_ACTIVITY : []),
    [demoMode],
  );

  const filtered = React.useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return sourceRows.filter((item) => {
      const unifiedKey = overallStatusMeta(item.status, item.reason).key;
      if (statusFilter !== "all" && unifiedKey !== statusFilter) return false;
      if (!normalized) return true;

      return [
        item.documentId,
        item.studentName,
        item.documentType,
        item.fileName,
        item.verificationId,
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalized);
    });
  }, [sourceRows, query, statusFilter]);

  const hasFilters = query.trim().length > 0 || statusFilter !== "all";

  function clearFilters() {
    setQuery("");
    setStatusFilter("all");
  }

  function toggleDetails(id: string) {
    setExpandedId((current) => (current === id ? null : id));
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Audit records"
        description="Search and filter verification outcomes across submitted certificates."
      />

      <CardContent className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <label htmlFor="history-search" className="sr-only">
                Search verification history
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                id="history-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search document ID, student, or type…"
                className="pl-9"
              />
            </div>

            <div className="sm:w-52">
              <label htmlFor="history-status" className="sr-only">
                Filter by verification status
              </label>
              <Select
                id="history-status"
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as StatusFilter)
                }
              >
                <option value="all">All statuses</option>
                {FILTER_OPTIONS.map((key) => (
                  <option key={key} value={key}>
                    {UNIFIED_STATUS_META[key].label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 lg:justify-end">
            <p className="text-xs text-muted tabular-nums" aria-live="polite">
              {filtered.length} of {sourceRows.length} records
            </p>
            {hasFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearFilters}
              >
                Clear filters
              </Button>
            ) : null}
          </div>
        </div>

        {!isHydrated ? (
          <div className="space-y-3" aria-busy="true">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : sourceRows.length === 0 ? (
          <EmptyState
            icon={History}
            title="No verification history"
            description="Enable Demo data from the user menu or verify certificates to populate audit records."
            action={
              <Link
                href="/console/verify"
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                Verify document
              </Link>
            }
            className="py-10"
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No records match these filters"
            description="Try a different document ID, student name, document type, or verification status."
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={clearFilters}
              >
                Clear filters
              </Button>
            }
            className="py-10"
          />
        ) : (
          <>
            <ul className="divide-y divide-border rounded-xl border border-border md:hidden">
              {filtered.map((item) => (
                <HistoryCard
                  key={item.id}
                  item={item}
                  expanded={expandedId === item.id}
                  onToggle={() => toggleDetails(item.id)}
                />
              ))}
            </ul>

            <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
              <table className="w-full min-w-[920px] border-collapse text-left text-sm">
                <caption className="sr-only">
                  Verification history with document, student, status, and date
                  columns.
                </caption>
                <thead>
                  <tr className="border-b border-border bg-surface-2 text-xs font-medium tracking-normal text-muted">
                    <th scope="col" className="px-5 py-3 font-medium">
                      Document ID
                    </th>
                    <th scope="col" className="px-3 py-3 font-medium">
                      Student name
                    </th>
                    <th scope="col" className="px-3 py-3 font-medium">
                      Document type
                    </th>
                    <th scope="col" className="px-3 py-3 font-medium">
                      Status
                    </th>
                    <th scope="col" className="px-3 py-3 font-medium">
                      Date
                    </th>
                    <th scope="col" className="px-5 py-3 text-right font-medium">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((item) => (
                    <HistoryRow
                      key={item.id}
                      item={item}
                      expanded={expandedId === item.id}
                      onToggle={() => toggleDetails(item.id)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function HistoryCard({
  item,
  expanded,
  onToggle,
}: {
  item: DemoActivityItem;
  expanded: boolean;
  onToggle: () => void;
}) {
  const meta = overallStatusMeta(item.status, item.reason);
  const detailsId = `history-details-mobile-${item.id}`;

  return (
    <li className="p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">
            {item.studentName}
          </p>
          <p className="mt-0.5 truncate font-mono text-xs text-muted">
            {item.documentId}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <StatusBadge tone={meta.tone} icon={meta.icon} title={meta.description}>
            {meta.label}
          </StatusBadge>
          {meta.reason ? (
            <p className="mt-1 text-xs text-muted">
              {meta.label} · {meta.reason}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div>
          <p className="text-muted">Document type</p>
          <p className="mt-0.5 font-medium text-foreground">
            {item.documentType}
          </p>
        </div>
        <div className="text-right tabular-nums">
          <p className="text-muted">Date</p>
          <p className="mt-0.5 font-medium text-foreground">
            {item.dateLabel} · {item.timeLabel}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={detailsId}
        aria-label={`${expanded ? "Hide" : "Show"} details for ${item.documentId}`}
        className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:rounded"
      >
        {expanded ? "Hide details" : "Details"}
        <ChevronDown
          className={cn("h-3.5 w-3.5 transition-transform", expanded && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {expanded ? (
        <div id={detailsId} className="mt-3">
          <HistoryDetails item={item} />
        </div>
      ) : null}
    </li>
  );
}

function HistoryRow({
  item,
  expanded,
  onToggle,
}: {
  item: DemoActivityItem;
  expanded: boolean;
  onToggle: () => void;
}) {
  const meta = overallStatusMeta(item.status, item.reason);
  const detailsId = `history-details-desktop-${item.id}`;

  return (
    <>
      <tr className="transition-colors hover:bg-surface-2/60">
        <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-muted">
          {item.documentId}
        </td>
        <td className="px-3 py-3.5">
          <p className="font-medium text-foreground">{item.studentName}</p>
          <p className="mt-0.5 max-w-[190px] truncate text-xs text-muted">
            {item.fileName}
          </p>
        </td>
        <td className="whitespace-nowrap px-3 py-3.5 text-sm text-muted">
          {item.documentType}
        </td>
        <td className="px-3 py-3.5">
          <div className="flex flex-col items-start gap-1">
            <StatusBadge tone={meta.tone} icon={meta.icon} title={meta.description}>
              {meta.label}
            </StatusBadge>
            {meta.reason ? (
              <span className="whitespace-nowrap text-xs text-muted">
                {meta.label} · {meta.reason}
              </span>
            ) : null}
          </div>
        </td>
        <td className="whitespace-nowrap px-3 py-3.5 text-xs text-muted tabular-nums">
          <span className="block text-foreground">{item.dateLabel}</span>
          <span className="mt-0.5 block">{item.timeLabel}</span>
        </td>
        <td className="px-5 py-3.5 text-right">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            aria-controls={detailsId}
            aria-label={`${expanded ? "Hide" : "Show"} details for ${item.documentId}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:rounded"
          >
            Details
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 transition-transform",
                expanded && "rotate-180",
              )}
              aria-hidden="true"
            />
          </button>
        </td>
      </tr>
      {expanded ? (
        <tr id={detailsId} className="bg-surface-2/70">
          <td colSpan={6} className="px-5 py-4">
            <HistoryDetails item={item} />
          </td>
        </tr>
      ) : null}
    </>
  );
}

function HistoryDetails({ item }: { item: DemoActivityItem }) {
  const meta = overallStatusMeta(item.status, item.reason);

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone={meta.tone} icon={meta.icon}>
          {meta.reason ? `${meta.label} · ${meta.reason}` : meta.label}
        </StatusBadge>
        <span className="font-mono text-xs text-muted">
          {item.verificationId}
        </span>
      </div>
      <dl className="mt-3 grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
        <Detail label="File name" value={item.fileName} />
        <Detail label="Issuer" value={item.issuer} />
        <Detail label="Document type" value={item.documentType} />
        <Detail
          label="Submitted"
          value={`${item.dateLabel} · ${item.timeLabel}`}
        />
      </dl>
      <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-muted">
        {meta.description}
      </p>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="mt-1 break-words text-xs text-foreground">
        {value || "—"}
      </dd>
    </div>
  );
}
