import Link from "next/link";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";

import { CertificatePreview } from "@/components/landing/certificate-preview";
import { hero } from "@/content/landing";

export function Hero() {
  return (
    <section className="on-dark relative overflow-hidden bg-[#060b18] text-[var(--lp-ink)]">
      <div aria-hidden="true" className="hero-grid absolute inset-0" />
      <div aria-hidden="true" className="hero-glow absolute inset-0" />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/35 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute bottom-0 left-1/2 h-40 w-[80%] -translate-x-1/2 rounded-full bg-cyan-400/[0.06] blur-3xl"
      />

      <div className="relative mx-auto grid w-full max-w-7xl items-center gap-16 px-4 pb-24 pt-16 sm:px-6 sm:pt-20 lg:grid-cols-[1.06fr_0.94fr] lg:gap-10 lg:px-8 lg:pb-28 lg:pt-24 xl:gap-16">
        <div className="hero-enter">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium tracking-wide text-slate-300 shadow-[0_0_30px_-12px_rgba(45,212,191,0.5)]">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-300 opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-teal-300" />
            </span>
            {hero.eyebrow}
          </p>

          <h1 className="mt-6 max-w-[13ch] text-balance text-[42px] font-semibold leading-[46px] tracking-[-0.04em] text-white sm:text-[48px] sm:leading-[52px] lg:text-[56px] lg:leading-[60px]">
            {hero.titleLead}{" "}
            <span className="bg-gradient-to-r from-cyan-200 via-teal-300 to-cyan-300 bg-clip-text text-transparent">
              {hero.titleAccent}
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-[17px] leading-7 text-slate-300 sm:text-lg sm:leading-8">
            {hero.subhead}
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href={hero.primaryCta.href}
              className="group inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-cyan-300 px-5 text-sm font-semibold text-[#04121a] shadow-[0_16px_40px_-18px_rgba(34,211,238,0.9)] transition-all hover:bg-cyan-200"
            >
              {hero.primaryCta.label}
              <ArrowRight
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            <Link
              href={hero.secondaryCta.href}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/[0.03] px-5 text-sm font-medium text-white transition-colors hover:border-white/25 hover:bg-white/[0.07]"
            >
              {hero.secondaryCta.label}
            </Link>
          </div>

          <ul className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2.5">
            {hero.proofPoints.map((point) => (
              <li
                key={point}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-400"
              >
                <Check
                  className="h-3.5 w-3.5 text-teal-300"
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="hero-enter hero-enter-delay relative mx-auto w-full max-w-[460px] lg:max-w-none">
          <CertificatePreview />
          <div className="mt-12 flex items-center justify-center gap-2 text-[11px] font-medium text-slate-500 lg:mt-10">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-400/80" aria-hidden="true" />
            {hero.previewLabel}
          </div>
        </div>
      </div>
    </section>
  );
}
