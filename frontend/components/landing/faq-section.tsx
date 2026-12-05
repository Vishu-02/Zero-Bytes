import { FAQ } from "@/components/landing/faq";
import { Section } from "@/components/landing/section";
import { faq } from "@/content/landing";

export function FaqSection() {
  return (
    <Section
      id="faq"
      eyebrow={faq.eyebrow}
      title={faq.title}
      description={faq.description}
      className="bg-[var(--lp-bg)]"
    >
      <div data-reveal className="mx-auto mt-10 max-w-3xl lg:mt-12">
        <FAQ items={faq.items} />
      </div>
    </Section>
  );
}
