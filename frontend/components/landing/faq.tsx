"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

export function FAQ({
  items,
  idPrefix = "faq",
}: {
  items: readonly { question: string; answer: string }[];
  idPrefix?: string;
}) {
  const [openIndex, setOpenIndex] = React.useState<number | null>(null);
  const baseId = React.useId();

  return (
    <div className="divide-y divide-[var(--lp-border)] overflow-hidden rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] shadow-[var(--lp-card-shadow)]">
      {items.map((item, index) => {
        const open = openIndex === index;
        const buttonId = `${idPrefix}-${baseId}-button-${index}`;
        const panelId = `${idPrefix}-${baseId}-panel-${index}`;

        return (
          <div key={item.question}>
            <h3>
              <button
                type="button"
                id={buttonId}
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenIndex(open ? null : index)}
                className="flex w-full items-center justify-between gap-6 px-5 py-5 text-left transition-colors hover:bg-[var(--lp-surface-2)] sm:px-7 sm:py-6"
              >
                <span className="text-[15px] font-medium leading-6 text-[var(--lp-ink)] sm:text-base">
                  {item.question}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--lp-border)] bg-[var(--lp-surface-2)] text-[var(--lp-muted)] transition-transform duration-300",
                    open && "rotate-180 text-[var(--lp-accent)]",
                  )}
                >
                  <ChevronDown className="h-4 w-4" />
                </span>
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              aria-hidden={!open}
              inert={!open}
              className={cn(
                "grid transition-[grid-template-rows] duration-300 ease-out",
                open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
              )}
            >
              <div className="overflow-hidden">
                <p className="max-w-3xl px-5 pb-6 pr-14 text-sm leading-7 text-[var(--lp-muted)] sm:px-7 sm:pb-7 sm:pr-20">
                  {item.answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
