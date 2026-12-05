import { FeatureCard } from "@/components/landing/feature-card";
import { Section } from "@/components/landing/section";
import { useCases } from "@/content/landing";

export function UseCasesSection() {
  return (
    <Section
      id="use-cases"
      eyebrow={useCases.eyebrow}
      title={useCases.title}
      description={useCases.description}
      className="bg-[var(--lp-bg-soft)]"
    >
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4">
        {useCases.cards.map((card, index) => (
          <FeatureCard
            key={card.title}
            icon={card.icon}
            title={card.title}
            body={card.body}
            index={index}
          />
        ))}
      </div>
    </Section>
  );
}
