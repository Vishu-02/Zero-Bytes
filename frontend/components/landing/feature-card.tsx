import type * as React from "react";

import { LandingIcon } from "@/components/landing/landing-icon";
import { cn } from "@/lib/utils";

type RevealStyle = React.CSSProperties & { "--reveal-delay"?: string };

export function FeatureCard({
  icon,
  title,
  body,
  index = 0,
  className,
}: {
  icon: string;
  title: string;
  body: string;
  index?: number;
  className?: string;
}) {
  return (
    <article
      data-reveal
      style={{ "--reveal-delay": `${index * 70}ms` } as RevealStyle}
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-6 shadow-[var(--lp-card-shadow)] transition-colors duration-300 hover:border-[var(--lp-border-strong)] sm:p-7",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--lp-accent)]/45 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-2)] text-[var(--lp-accent)]">
        <LandingIcon name={icon} className="h-5 w-5" />
      </span>
      <h3 className="mt-5 text-[17px] font-semibold tracking-[-0.01em] text-[var(--lp-ink)]">
        {title}
      </h3>
      <p className="mt-2 text-sm leading-6 text-[var(--lp-muted)]">{body}</p>
    </article>
  );
}
