import type * as React from "react";
import Link from "next/link";
import { Check, ShieldCheck } from "lucide-react";

import { FeatureCard } from "@/components/landing/feature-card";
import { LandingIcon } from "@/components/landing/landing-icon";
import { Section } from "@/components/landing/section";
import { StepCard } from "@/components/landing/step-card";
import { audiences, howItWorks, problem } from "@/content/landing";

export function ProblemSection() {
  return (
    <Section
      id="problem"
      eyebrow={problem.eyebrow}
      title={problem.title}
      description={problem.description}
      className="bg-[var(--lp-bg)]"
    >
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-14 lg:grid-cols-3">
        {problem.cards.map((card, index) => (
          <FeatureCard
            key={card.title}
            icon={card.icon}
            title={card.title}
            body={card.body}
            index={index}
          />
        ))}
      </div>
      <p
        data-reveal
        className="mt-6 flex items-start gap-2 text-[11px] leading-5 text-[var(--lp-muted)]"
      >
        <ShieldCheck
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--lp-accent)]"
          aria-hidden="true"
        />
        {problem.note}
      </p>
    </Section>
  );
}

export function HowItWorksSection() {
  return (
    <Section
      id="how-it-works"
      eyebrow={howItWorks.eyebrow}
      title={howItWorks.title}
      description={howItWorks.description}
      className="bg-[var(--lp-bg-soft)]"
    >
      <div className="mt-12 grid gap-6 lg:mt-14 lg:grid-cols-3 lg:gap-8">
        {howItWorks.steps.map((step, index) => (
          <StepCard
            key={step.number}
            number={step.number}
            icon={step.icon}
            title={step.title}
            body={step.body}
            detail={step.detail}
            index={index}
            isLast={index === howItWorks.steps.length - 1}
          />
        ))}
      </div>
    </Section>
  );
}

export function AudiencesSection() {
  return (
    <Section
      id="audiences"
      eyebrow={audiences.eyebrow}
      title={audiences.title}
      description={audiences.description}
      className="bg-[var(--lp-bg)]"
    >
      <div className="mt-12 grid gap-5 lg:mt-14 lg:grid-cols-2 lg:gap-6">
        {audiences.columns.map((column, columnIndex) => {
          return (
            <article
              key={column.id}
              id={column.id}
              data-reveal
              style={
                {
                  "--reveal-delay": `${columnIndex * 90}ms`,
                } as React.CSSProperties
              }
              className="scroll-mt-28 rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-6 shadow-[var(--lp-card-shadow)] sm:p-8"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-2)] text-[var(--lp-accent)]">
                  <LandingIcon name={column.icon} className="h-5 w-5" />
                </span>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--lp-accent)]">
                  {column.label}
                </p>
              </div>

              <h3 className="mt-5 text-2xl font-semibold tracking-[-0.025em] text-[var(--lp-ink)]">
                {column.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-[var(--lp-muted)]">
                {column.description}
              </p>

              <ul className="mt-6 space-y-4 border-t border-[var(--lp-border)] pt-6">
                {column.bullets.map((bullet) => {
                  return (
                    <li key={bullet.title} className="flex gap-3">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--lp-border)] bg-[var(--lp-surface-2)] text-[var(--lp-accent)]">
                        <LandingIcon name={bullet.icon} className="h-3.5 w-3.5" />
                      </span>
                      <div>
                        <p className="text-[13px] font-semibold text-[var(--lp-ink)]">
                          {bullet.title}
                        </p>
                        <p className="mt-0.5 text-[12px] leading-5 text-[var(--lp-muted)]">
                          {bullet.body}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <Link
                href={column.cta.href}
                className="mt-7 inline-flex items-center gap-2 text-[13px] font-semibold text-[var(--lp-accent)] transition-colors hover:text-[var(--lp-accent-strong)]"
              >
                {column.cta.label}
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </article>
          );
        })}
      </div>
    </Section>
  );
}
