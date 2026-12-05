import type * as React from "react";

import { cn } from "@/lib/utils";

export function Section({
  id,
  eyebrow,
  title,
  description,
  children,
  className,
  containerClassName,
  headerClassName,
  decoration,
  align = "center",
}: {
  id?: string;
  eyebrow?: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  containerClassName?: string;
  headerClassName?: string;
  decoration?: React.ReactNode;
  align?: "left" | "center";
}) {
  const titleId = id ? `${id}-title` : undefined;

  return (
    <section
      id={id}
      aria-labelledby={title ? titleId : undefined}
      className={cn("landing-section scroll-mt-24 py-20 sm:py-24 lg:py-28", className)}
    >
      {decoration}
      <div
        className={cn(
          "mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8",
          containerClassName,
        )}
      >
        {title ? (
          <header
            data-reveal
            className={cn(
              "max-w-2xl",
              align === "center" && "mx-auto text-center",
              headerClassName,
            )}
          >
            {eyebrow ? (
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--lp-accent)]">
                {eyebrow}
              </p>
            ) : null}
            <h2
              id={titleId}
              className="mt-4 text-balance text-3xl font-semibold tracking-[-0.025em] text-[var(--lp-ink)] sm:text-4xl lg:text-[40px] lg:leading-[46px]"
            >
              {title}
            </h2>
            {description ? (
              <p className="mt-4 text-base leading-7 text-[var(--lp-muted)] sm:text-[17px]">
                {description}
              </p>
            ) : null}
          </header>
        ) : null}
        {children}
      </div>
    </section>
  );
}
