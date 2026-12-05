# Editing the landing page

All landing-page copy lives in **`content/landing.ts`**. No headline, bullet, FAQ answer, button label, or footer link is duplicated in JSX.

## Change the product name

Edit the `site` object at the top of `content/landing.ts`:

```ts
export const site = {
  name: "DocuProof",        // used in <title>, OG image, logo, footer
  team: "Zero-Bytes",
  tagline: "Prove every document is real.",
  ...
};
```

The name flows into the root layout title, the Open Graph image (`app/opengraph-image.tsx`), the nav logo, and the footer. If you pick a different product name, update `site.name` and `site.tagline` only.

## Where each section's copy is

| Section | Export in `content/landing.ts` |
|---|---|
| Nav links + buttons | `nav` |
| Hero headline, subhead, CTAs, certificate mockup | `hero` |
| Interactive tamper demo (fields, labels, hash copy) | `tamperDemo` |
| Problem cards | `problem` |
| How it works steps | `howItWorks` |
| For issuers / For verifiers | `audiences` |
| Security items + architecture diagram | `security` |
| Use cases | `useCases` |
| FAQ questions + answers | `faq` |
| Final CTA | `finalCta` |
| Footer columns + legal line | `footer` |
| Accessible labels (skip link, menu, theme) | `a11y` |

Icons are referenced by name (e.g. `icon: "qr-code"`). The names map to Lucide icons in `components/landing/icon-map.ts`; add a new name there if you need a different glyph.

## Reusable components

| Component | File |
|---|---|
| `Section` (eyebrow + heading + description + container) | `components/landing/section.tsx` |
| `FeatureCard` (icon + title + body card) | `components/landing/feature-card.tsx` |
| `StepCard` (numbered step with connector) | `components/landing/step-card.tsx` |
| `TamperDemo` (Web Crypto SHA-256 live demo) | `components/landing/tamper-demo.tsx` |
| `FAQ` (accessible accordion) | `components/landing/faq.tsx` |

## SEO and social

- `metadataBase`, title, description, Open Graph, and Twitter are in `app/layout.tsx`.
- The canonical URL and structured data are in `app/page.tsx`.
- The OG image is generated at build time by `app/opengraph-image.tsx` (1200×630).
- `app/robots.ts` allows `/` and disallows `/console`; `app/sitemap.ts` lists `/`.
- Set `NEXT_PUBLIC_SITE_URL` in `.env.local` (or the deployment environment) so canonical URLs, the sitemap, and the OG image use the real origin.

## Naming note

`DocuProof` and `Zero-Bytes` are used throughout. If the team settles on a different name, grep for `DocuProof` and `Zero-Bytes` in `content/`, `components/`, `lib/`, and `app/` and update the remaining occurrences (mostly console chrome and metadata).
