import { Check, ShieldCheck } from "lucide-react";

import { PseudoQR } from "@/components/landing/pseudo-qr";
import { a11y, hero } from "@/content/landing";

export function CertificatePreview() {
  const preview = hero.preview;

  return (
    <div className="relative mx-auto w-full max-w-[440px] lg:max-w-[460px]">
      <div
        aria-hidden="true"
        className="absolute -inset-8 rounded-[42px] bg-cyan-400/10 blur-3xl"
      />

      <div
        aria-label={a11y.certificatePreview}
        role="img"
        className="relative rotate-[-1.25deg] rounded-[20px] border border-white/25 bg-[#fbfaf6] p-5 text-slate-900 shadow-[0_45px_120px_-35px_rgba(0,0,0,0.85)] transition-transform duration-500 hover:rotate-0 sm:p-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[20px] ring-1 ring-inset ring-black/[0.06]"
        />

        <div className="flex items-center justify-between gap-3 border-b border-slate-900/10 pb-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-teal-800/20 bg-teal-800/[0.06] font-mono text-[11px] font-semibold text-teal-900">
              NU
            </span>
            <div className="min-w-0">
              <p className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-800">
                {preview.institution}
              </p>
              <p className="text-[9px] font-medium uppercase tracking-[0.14em] text-slate-500">
                Office of the Registrar
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-teal-800/15 bg-teal-800/[0.05] px-2 py-1 font-mono text-[8px] font-semibold uppercase tracking-[0.12em] text-teal-900">
            <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
            Verified
          </span>
        </div>

        <div className="pt-5">
          <p className="text-center text-[9px] font-semibold uppercase tracking-[0.24em] text-slate-500">
            {preview.documentType}
          </p>
          <p className="mt-3 text-center text-[11px] text-slate-500">
            {preview.certifiedLine}
          </p>
          <p className="mt-1.5 text-center text-[26px] font-semibold leading-tight tracking-[-0.03em] text-slate-950">
            {preview.recipient}
          </p>
          <p className="mt-2 text-center text-[12px] leading-5 text-slate-600">
            has completed{" "}
            <span className="font-medium text-slate-900">{preview.program}</span>
          </p>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2 rounded-lg border border-slate-900/10 bg-white/70 px-3 py-3">
          <div>
            <p className="text-[8px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              {preview.issueDateLabel}
            </p>
            <p className="mt-1 text-[10px] font-semibold text-slate-900">
              {preview.issueDate}
            </p>
          </div>
          <div className="border-x border-slate-900/10 px-3">
            <p className="text-[8px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              {preview.gradeLabel}
            </p>
            <p className="mt-1 text-[10px] font-semibold text-slate-900">
              {preview.grade}
            </p>
          </div>
          <div className="pl-1">
            <p className="text-[8px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              {preview.credentialLabel}
            </p>
            <p className="mt-1 truncate font-mono text-[8px] font-medium text-slate-700">
              {preview.credentialId}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-end justify-between gap-4 border-t border-slate-900/10 pt-4">
          <div className="flex items-center gap-3">
            <div className="relative rounded-lg border border-slate-900/15 bg-white p-1.5">
              <div className="h-16 w-16 text-slate-900">
                <PseudoQR seed={`hero-${preview.credentialId}`} />
              </div>
              <span
                aria-hidden="true"
                className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white"
              >
                <Check className="h-3 w-3" strokeWidth={3} />
              </span>
            </div>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                {preview.sealLabel}
              </p>
              <p className="mt-1 font-mono text-[9px] text-slate-700">
                {preview.hash}
              </p>
              <p className="mt-1 text-[9px] text-slate-500">
                {preview.signatureLabel}
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className="font-mono text-[8px] font-semibold uppercase tracking-[0.14em] text-teal-800">
              {preview.signatureAlgorithm}
            </p>
            <div className="mt-1.5 ml-auto w-16 border-t border-slate-400/70 pt-1 text-right font-[cursive] text-[13px] leading-none text-slate-700">
              A. Mensah
            </div>
            <p className="mt-1 text-[8px] uppercase tracking-[0.12em] text-slate-500">
              Registrar
            </p>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-5 left-3 flex items-center gap-2.5 rounded-xl border border-emerald-300/25 bg-[#07150f]/95 px-3.5 py-2.5 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.9)] backdrop-blur sm:-left-5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-300/20 bg-emerald-400/10 text-emerald-300">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-[12px] font-semibold text-emerald-100">
            {preview.badgeTitle}
            <span className="mx-1 text-emerald-300/50">·</span>
            <span className="font-medium text-emerald-200/90">
              {preview.badgeDetail}
            </span>
          </p>
          <p className="mt-0.5 font-mono text-[9px] text-emerald-200/55">
            {preview.badgeFooter}
          </p>
        </div>
      </div>
    </div>
  );
}
