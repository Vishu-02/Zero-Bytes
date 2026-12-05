import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { finalCta } from "@/content/landing";

export function FinalCta() {
  return (
    <section
      aria-labelledby="final-cta-title"
      className="on-dark relative overflow-hidden bg-[#060b18] py-20 sm:py-24 lg:py-28"
    >
      <div aria-hidden="true" className="hero-grid absolute inset-0 opacity-50" />
      <div aria-hidden="true" className="hero-glow absolute inset-0 opacity-70" />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/30 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 h-[340px] w-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-400/[0.07] blur-3xl"
      />

      <div
        data-reveal
        className="relative mx-auto max-w-3xl px-4 text-center sm:px-6"
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--lp-accent)]">
          {finalCta.eyebrow}
        </p>
        <h2
          id="final-cta-title"
          className="mt-4 text-balance text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl lg:text-[44px] lg:leading-[50px]"
        >
          {finalCta.title}
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-[15px] leading-7 text-slate-300 sm:text-base">
          {finalCta.body}
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href={finalCta.primaryCta.href}
            className="group inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-cyan-300 px-5 text-sm font-semibold text-[#04121a] shadow-[0_16px_40px_-18px_rgba(34,211,238,0.9)] transition-colors hover:bg-cyan-200"
          >
            {finalCta.primaryCta.label}
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
          <Link
            href={finalCta.secondaryCta.href}
            className="inline-flex h-11 items-center justify-center rounded-lg border border-white/15 bg-white/[0.03] px-5 text-sm font-medium text-white transition-colors hover:border-white/25 hover:bg-white/[0.07]"
          >
            {finalCta.secondaryCta.label}
          </Link>
        </div>
      </div>
    </section>
  );
}
