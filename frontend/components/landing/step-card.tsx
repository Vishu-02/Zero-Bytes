import type * as React from "react";
import { ArrowRight } from "lucide-react";

import { LandingIcon } from "@/components/landing/landing-icon";
import { cn } from "@/lib/utils";

type RevealStyle = React.CSSProperties & { "--reveal-delay"?: string };

export function StepCard({
  number,
  icon,
  title,
  body,
  detail,
  index = 0,
  isLast = false,
  className,
}: {
  number: string;
  icon: string;
  title: string;
  body: string;
  detail: string;
  index?: number;
  isLast?: boolean;
  className?: string;
}) {
  return (
    <div
      data-reveal
      style={{ "--reveal-delay": `${index * 90}ms` } as RevealStyle}
      className={cn("relative h-full", className)}
    >
      <article className="flex h-full flex-col rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-6 shadow-[var(--lp-card-shadow)] sm:p-7">
        <div className="flex items-center justify-between gap-4">
          <span className="font-mono text-xs font-medium tracking-[0.14em] text-[var(--lp-accent)]">
            {number}
          </span>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-2)] text-[var(--lp-accent)]">
            <LandingIcon name={icon} className="h-5 w-5" />
          </span>
        </div>
        <h3 className="mt-6 text-lg font-semibold tracking-[-0.01em] text-[var(--lp-ink)]">
          {title}
        </h3>
        <p className="mt-2 flex-1 text-sm leading-6 text-[var(--lp-muted)]">
          {body}
        </p>
        <p className="mt-5 inline-flex w-fit items-center rounded-full border border-[var(--lp-border)] bg-[var(--lp-surface-2)] px-2.5 py-1 font-mono text-[10px] tracking-wide text-[var(--lp-muted)]">
          {detail}
        </p>
      </article>

      {!isLast ? (
        <span
          aria-hidden="true"
          className="absolute -right-[22px] top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--lp-border)] bg-[var(--lp-surface)] text-[var(--lp-accent)] lg:flex"
        >
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      ) : null}
    </div>
  );
}
