import { ArrowRight } from "lucide-react";

import { LandingIcon } from "@/components/landing/landing-icon";
import { security } from "@/content/landing";
import { cn } from "@/lib/utils";

export function SecurityDiagram() {
  const { diagram } = security;

  return (
    <div
      data-reveal
      className="mt-12 rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-5 shadow-[var(--lp-card-shadow)] sm:p-7 lg:mt-14"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--lp-accent)]">
            {diagram.label}
          </p>
          <h3 className="mt-2 text-xl font-semibold tracking-[-0.02em] text-[var(--lp-ink)]">
            {diagram.title}
          </h3>
        </div>
        <p className="text-[12px] text-[var(--lp-muted)]">{diagram.description}</p>
      </div>

      <ol className="mt-7 flex flex-col gap-2 lg:flex-row lg:items-stretch">
        {diagram.nodes.map((node, index) => {
          const last = index === diagram.nodes.length - 1;

          return (
            <li key={node.title} className="flex flex-1 flex-col lg:flex-row">
              <div
                className={cn(
                  "flex flex-1 items-center gap-3 rounded-xl border p-3.5 lg:flex-col lg:items-start lg:gap-2.5",
                  last
                    ? "border-[var(--lp-accent)]/35 bg-[var(--lp-accent-soft)]"
                    : "border-[var(--lp-border)] bg-[var(--lp-surface-2)]",
                )}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] text-[var(--lp-accent)]">
                  <LandingIcon name={node.icon} className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[var(--lp-ink)]">
                    {node.title}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-4 text-[var(--lp-muted)]">
                    {node.detail}
                  </p>
                </div>
              </div>

              {!last ? (
                <span
                  aria-hidden="true"
                  className="flex items-center justify-center py-1 text-[var(--lp-border-strong)] lg:px-1.5 lg:py-0"
                >
                  <ArrowRight className="h-3.5 w-3.5 rotate-90 lg:rotate-0" />
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>

      <p className="mt-5 border-t border-[var(--lp-border)] pt-4 text-[11px] leading-5 text-[var(--lp-muted)]">
        {diagram.note}
      </p>
    </div>
  );
}
