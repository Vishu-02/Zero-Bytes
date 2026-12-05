"use client";

import * as React from "react";
import { ChevronDown, Search, SearchX } from "lucide-react";

import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { OVERALL_STATUSES, type OverallStatus } from "@/lib/contracts";
import {
  DASHBOARD_DEMO_ACTIVITY,
  type DemoActivityItem,
} from "@/lib/mock-dashboard";
import { overallStatusMeta } from "@/lib/status";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | OverallStatus;

export function HistoryTable() {
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all");
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  const filtered = React.useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return DASHBOARD_DEMO_ACTIVITY.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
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
  }, [query, statusFilter]);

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
        description="Browse the demo verification ledger and inspect individual record metadata."
        action={<Badge variant="warning">Demo data</Badge>}
      />

      <CardContent className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <label htmlFor="history-search" className="sr-only">
                Search verification history
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-2"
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
                {OVERALL_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {overallStatusMeta(status).shortLabel}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 lg:justify-end">
            <p className="text-[11px] text-muted-2" aria-live="polite">
              {filtered.length} of {DASHBOARD_DEMO_ACTIVITY.length} records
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

        {filtered.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No records match these filters"
            description="Try a different document ID, student name, document type, or verification status."
            action={
              <Button type="button" variant="secondary" size="sm" onClick={clearFilters}>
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
                  Demo verification history with document, student, status, and
                  date columns. All records are illustrative.
                </caption>
                <thead>
                  <tr className="border-b border-border bg-surface-2 text-[10px] uppercase tracking-[0.14em] text-muted-2">
                    <th scope="col" className="px-5 py-2.5 font-medium">
                      Document ID
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Student name
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Document type
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Verification status
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Date
                    </th>
                    <th scope="col" className="px-5 py-2.5 text-right font-medium">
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
  const meta = overallStatusMeta(item.status);
  const detailsId = `history-details-mobile-${item.id}`;

  return (
    <li className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">
            {item.studentName}
          </p>
          <p className="mt-0.5 truncate font-mono text-[10px] text-muted-2">
            {item.documentId}
          </p>
        </div>
        <StatusBadge tone={meta.tone} title={meta.description}>
          {meta.shortLabel}
        </StatusBadge>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-2">
            Document type
          </p>
          <p className="mt-0.5 text-muted">{item.documentType}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-wider text-muted-2">
            Date
          </p>
          <p className="mt-0.5 text-muted">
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
        className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:text-primary-strong focus-visible:outline-none focus-visible:underline"
      >
        {expanded ? "Hide details" : "Details"}
        <ChevronDown
          className={cn("h-3 w-3 transition-transform", expanded && "rotate-180")}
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
  const meta = overallStatusMeta(item.status);
  const detailsId = `history-details-desktop-${item.id}`;

  return (
    <>
      <tr className="transition-colors hover:bg-surface-2/60">
        <td className="whitespace-nowrap px-5 py-3.5 font-mono text-[11px] text-muted">
          {item.documentId}
        </td>
        <td className="px-3 py-3.5">
          <p className="font-medium text-foreground">{item.studentName}</p>
          <p className="mt-0.5 max-w-[190px] truncate text-[10px] text-muted-2">
            {item.fileName}
          </p>
        </td>
        <td className="whitespace-nowrap px-3 py-3.5 text-xs text-muted">
          {item.documentType}
        </td>
        <td className="px-3 py-3.5">
          <StatusBadge tone={meta.tone} title={meta.description}>
            {meta.shortLabel}
          </StatusBadge>
        </td>
        <td className="whitespace-nowrap px-3 py-3.5 text-[11px] text-muted">
          <span className="block">{item.dateLabel}</span>
          <span className="mt-0.5 block text-muted-2">{item.timeLabel}</span>
        </td>
        <td className="px-5 py-3.5 text-right">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            aria-controls={detailsId}
            aria-label={`${expanded ? "Hide" : "Show"} details for ${item.documentId}`}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:text-primary-strong focus-visible:outline-none focus-visible:underline"
          >
            Details
            <ChevronDown
              className={cn(
                "h-3 w-3 transition-transform",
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
  const meta = overallStatusMeta(item.status);

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="neutral">Demo record</Badge>
        <Badge variant={meta.tone}>{meta.shortLabel}</Badge>
        <span className="font-mono text-[10px] text-muted-2">
          {item.verificationId}
        </span>
      </div>
      <dl className="mt-3 grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
        <Detail label="File name" value={item.fileName} mono />
        <Detail label="Issuer" value={item.issuer} />
        <Detail label="Document type" value={item.documentType} />
        <Detail
          label="Submitted"
          value={`${item.dateLabel} · ${item.timeLabel}`}
        />
      </dl>
      <p className="mt-3 border-t border-border pt-3 text-[11px] leading-relaxed text-muted-2">
        {meta.description} This is an illustrative record; no report or
        verification result is stored for it.
      </p>
    </div>
  );
}

function Detail({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted-2">
        {label}
      </dt>
      <dd
        className={cn(
          "mt-1 break-words text-[11px] text-foreground",
          mono && "break-all font-mono",
        )}
      >
        {value || "—"}
      </dd>
    </div>
  );
}
