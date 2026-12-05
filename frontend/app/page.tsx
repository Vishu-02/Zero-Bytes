import type { Metadata } from "next";

import { FaqSection } from "@/components/landing/faq-section";
import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingNav } from "@/components/landing/landing-nav";
import { RevealObserver } from "@/components/landing/reveal-observer";
import {
  AudiencesSection,
  HowItWorksSection,
  ProblemSection,
} from "@/components/landing/sections";
import { SecuritySection } from "@/components/landing/security-section";
import { TamperDemo } from "@/components/landing/tamper-demo";
import { UseCasesSection } from "@/components/landing/use-cases";
import { a11y, site } from "@/content/landing";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: site.team,
      url: site.githubUrl,
    },
    {
      "@type": "SoftwareApplication",
      name: site.name,
      description: site.description,
      applicationCategory: "SecurityApplication",
      operatingSystem: "Web",
      url: site.siteUrl,
      publisher: { "@type": "Organization", name: site.team },
      featureList: [
        "Ed25519-signed certificate issuance",
        "QR seal verification",
        "SHA-256 manifest hashing",
        "OCR field-level tamper detection",
        "Revocation checks",
      ],
    },
  ],
};

export default function LandingPage() {
  return (
    <div className="landing min-h-screen bg-[var(--lp-bg)] text-[var(--lp-ink)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-cyan-300 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#04121a]"
      >
        {a11y.skipToContent}
      </a>

      <LandingNav />

      <main id="main-content">
        <Hero />
        <TamperDemo />
        <ProblemSection />
        <HowItWorksSection />
        <AudiencesSection />
        <SecuritySection />
        <UseCasesSection />
        <FaqSection />
        <FinalCta />
      </main>

      <LandingFooter />
      <RevealObserver />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
    </div>
  );
}
