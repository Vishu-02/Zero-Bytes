import { FeatureCard } from "@/components/landing/feature-card";
import { SecurityDiagram } from "@/components/landing/security-diagram";
import { Section } from "@/components/landing/section";
import { security } from "@/content/landing";

export function SecuritySection() {
  return (
    <Section
      id="security"
      eyebrow={security.eyebrow}
      title={security.title}
      description={security.description}
      className="on-dark relative overflow-hidden bg-[#060b18]"
      containerClassName="relative"
      decoration={
        <>
          <div aria-hidden="true" className="hero-grid absolute inset-0 opacity-55" />
          <div aria-hidden="true" className="hero-glow absolute inset-0 opacity-60" />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/30 to-transparent"
          />
        </>
      }
    >
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-14 lg:grid-cols-3">
        {security.items.map((item, index) => (
          <FeatureCard
            key={item.title}
            icon={item.icon}
            title={item.title}
            body={item.body}
            index={index}
          />
        ))}
      </div>
      <SecurityDiagram />
    </Section>
  );
}
