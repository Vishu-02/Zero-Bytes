import Link from "next/link";
import { ArrowUpRight, ShieldCheck } from "lucide-react";

import { Logo } from "@/components/landing/logo";
import { a11y, footer, site } from "@/content/landing";

function GitHubMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2.17c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.41-5.25 5.69.41.35.78 1.05.78 2.12v3.14c0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5Z" />
    </svg>
  );
}

export function LandingFooter() {
  return (
    <footer className="on-dark border-t border-white/10 bg-[#050a14] text-[var(--lp-ink)]">
      <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_2fr] lg:gap-16">
          <div>
            <Logo name={site.name} team={site.team} variant="dark" />
            <p className="mt-5 max-w-xs text-[13px] leading-6 text-[var(--lp-muted)]">
              {footer.tagline}
            </p>
            <a
              href={site.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] font-medium text-slate-300 transition-colors hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
            >
              <GitHubMark className="h-3.5 w-3.5" />
              {site.team} on GitHub
              <ArrowUpRight className="h-3 w-3 opacity-60" aria-hidden="true" />
              <span className="sr-only">({a11y.externalLink})</span>
            </a>
          </div>

          <nav aria-label={a11y.footerNav}>
            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
              {footer.columns.map((column) => (
                <div key={column.title}>
                  <h2 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                    {column.title}
                  </h2>
                  <ul className="mt-3 space-y-2.5">
                    {column.links.map((link) =>
                      "external" in link && link.external ? (
                        <li key={link.label}>
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[13px] text-slate-400 transition-colors hover:text-white"
                          >
                            {link.label}
                            <ArrowUpRight
                              className="h-2.5 w-2.5 opacity-50"
                              aria-hidden="true"
                            />
                            <span className="sr-only">
                              ({a11y.externalLink})
                            </span>
                          </a>
                        </li>
                      ) : (
                        <li key={link.label}>
                          <Link
                            href={link.href}
                            className="text-[13px] text-slate-400 transition-colors hover:text-white"
                          >
                            {link.label}
                          </Link>
                        </li>
                      ),
                    )}
                  </ul>
                </div>
              ))}
            </div>
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-white/10 pt-6 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p className="inline-flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
            {footer.builtBy}
            <span className="text-slate-600">·</span>
            {site.hackathon}
          </p>
          <p>{footer.legal}</p>
        </div>

        <div className="mt-4 flex flex-col gap-2 text-[11px] text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <p>{site.copyright}</p>
          <p>
            {site.name} · {site.descriptor}
          </p>
        </div>
      </div>
    </footer>
  );
}
