# DocuProof Frontend

Next.js frontend for **DocuProof** — the Zero-Bytes digital identity and document authenticity checker.

This package provides the institution/verifier console: a dashboard, certificate issuance form, drag-and-drop verification workflow, and a forensic results report. All cryptography, QR decoding, OCR, and document processing stay on the FastAPI backend.

---

## Stack

| Area | Version / choice |
|---|---|
| Framework | Next.js `16.5.0` (App Router, Turbopack) |
| UI runtime | React `19.3.1` |
| Language | TypeScript `5.9.3` |
| Styling | Tailwind CSS `4.3.5` |
| Icons | Lucide React `1.87.0` |
| Forms | React Hook Form `7.92.0` + Zod `4.6.7` + `@hookform/resolvers` |
| HTTP | Axios `1.22.0` |
| Primitives | Local accessible components following shadcn/ui conventions |

> **Version note:** The repository documentation pins TypeScript `7.0.2`. The current `eslint-config-next@16.5.0` peer range is `>=4.8.4 <6.1.0`, which makes a clean `npm install` fail with TypeScript 7. This package uses TypeScript `5.9.3` so installation, linting, and Next.js builds work reproducibly. Revisit once the Next.js ESLint config supports TypeScript 7.

---

## Quick start

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Open <http://localhost:3000>.

The frontend expects the FastAPI backend at the configured base URL:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
```

The backend is not required for page navigation or form/upload UI interaction. API-backed actions show a clear connection error when it is unavailable.

### Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Production build + type checking |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `npm run typecheck` | `tsc --noEmit` |

---

## Routes

| Route | Page | Behaviour |
|---|---|---|
| `/` | Landing | Marketing page: hero, live tamper demo, problem, how it works, audiences, security, use cases, FAQ, CTA, footer |
| `/console` | Dashboard | Demo-labelled metrics, verification overview, recent activity, quick actions, live backend health |
| `/console/issue` | Issue Certificate | Validated issuance form, loading/error/success states, PDF download |
| `/console/verify` | Verify Document | Drag-and-drop upload, client pre-flight validation, progress/loading states |
| `/console/verify/results` | Verification Results | Session result rendered from the real API response, or a clear empty state |
| `/console/history` | Verification History | Demo-labelled audit ledger with search, status filter, expandable record details, and empty state |
| `/console/settings` | Settings | Demo profile, live backend configuration, session-result controls, and integration readiness |

The legacy console paths (`/issue`, `/verify`, `/history`, `/settings`) redirect to their `/console/*` equivalents via `next.config.ts`.

The responsive sidebar and mobile navigation drawer expose all five primary console destinations: Dashboard, Issue Certificate, Verify Document, Verification History, and Settings.

---

## Landing page

The marketing page at `/` is a server-rendered App Router page. All copy lives in one file so the product name and messaging can be changed in one place.

- **Content:** `content/landing.ts` — every headline, bullet, FAQ answer, and footer link.
- **Reusable components:** `components/landing/` — `Section`, `FeatureCard`, `StepCard`, `TamperDemo`, `FAQ`, plus hero, nav, footer, security diagram, and scroll-reveal observer.
- **Fonts:** Inter (body) and JetBrains Mono (IDs, hashes, code) via `next/font`, self-hosted at build time.
- **Theme:** `.landing` scoped CSS variables switch between light and dark; the nav has a persisted toggle, and `prefers-color-scheme` is respected by default.
- **SEO:** `metadataBase`, Open Graph/Twitter cards, `robots.txt`, `sitemap.xml`, and a generated `opengraph-image.png` (1200×630) from `app/opengraph-image.tsx`.
- **Performance:** No heavy client libraries. The only client components are the nav (mobile menu + theme), FAQ, tamper demo, theme toggle, and a single reveal observer. Scroll reveals use IntersectionObserver and are disabled under `prefers-reduced-motion`.

See [`content/README.md`](content/README.md) for how to edit the copy and rename the product.

---

## Architecture

```text
frontend/
├── app/
│   ├── layout.tsx              # Root metadata, fonts, theme bootstrap
│   ├── globals.css             # Tailwind theme, landing variables, animations, print/reduced-motion rules
│   ├── icon.svg                # DocuProof favicon
│   ├── page.tsx                # Landing page
│   ├── opengraph-image.tsx     # Generated OG image (1200×630)
│   ├── twitter-image.tsx       # Re-exports the OG image for Twitter cards
│   ├── robots.ts / sitemap.ts  # Crawl directives (console is noindexed)
│   └── console/
│       ├── layout.tsx          # Console shell (AppShell + providers), noindex
│       ├── page.tsx            # Dashboard
│       ├── issue/page.tsx
│       ├── history/page.tsx
│       ├── settings/page.tsx
│       └── verify/
│           ├── page.tsx
│           └── results/page.tsx
├── components/
│   ├── landing/                # Landing components (Section, FeatureCard, StepCard, TamperDemo, FAQ, …)
│   ├── dashboard/              # Stat cards, verification overview, activity table, quick actions, API status
│   ├── history/                # Searchable/filterable demo audit ledger
│   ├── issue/                  # Contract-aligned form and issuance response
│   ├── layout/                 # Responsive shell, sidebar, topbar, demo profile, brand
│   ├── providers/              # Shared API health + demo-mode contexts
│   ├── results/                # Hero, summary, comparisons, discrepancies, report
│   ├── settings/               # Demo profile, backend, session, and readiness panels
│   ├── ui/                     # Reusable primitives (button, card, field, alert, …)
│   └── verify/                 # Uploader and verification loader
├── content/
│   ├── landing.ts              # All landing-page copy (single source of truth)
│   └── README.md               # How to edit the landing copy
├── lib/
│   ├── api.ts                  # All HTTP calls, error normalisation, timeouts
│   ├── contracts.ts            # API request/response interfaces
│   ├── validation.ts           # Zod schema mirroring the issuance contract
│   ├── upload.ts               # Upload constants + client pre-flight checks
│   ├── verification-store.ts   # Session-only result handoff
│   ├── status.ts               # Status/enum presentation metadata
│   ├── navigation.ts           # Console route metadata
│   └── mock-dashboard.ts       # Clearly marked illustrative dashboard data
└── README.md
```

### Separation rules

- **API access only in `lib/api.ts`.** Components never call `fetch`/Axios directly.
- **Contract types in `lib/contracts.ts`.** Mirrors `docs/API_CONTRACT.md`.
- **No cryptography or OCR in the browser.** The UI displays backend-reported results.
- **No fabricated outcomes.** Issuance success, verification success, and status badges are populated only from API responses. Dashboard, history, and profile demo data are clearly labelled as illustrative.

---

## API integration

Documented endpoints used (from `docs/API_CONTRACT.md`):

| Method | Endpoint | Used by |
|---|---|---|
| `GET` | `/health` | Sidebar/top bar status + dashboard connection card |
| `POST` | `/documents/issue` | Issue Certificate form |
| `POST` | `/documents/verify` | Verify Document uploader |

Implementation details:

- Health checks poll every 60 seconds and can be refreshed manually.
- Verification uses a **60 second** client timeout (contract requires at least 30 seconds for OCR).
- Uploads use `multipart/form-data` with the field name `file`, exactly as specified.
- Standard API errors (`{ error: { code, message, details }, request_id }`) are parsed and shown with code/status/request ID.
- Network and timeout failures produce explicit, actionable messages rather than generic errors.
- `NEXT_PUBLIC_API_BASE_URL` is read at build time by Next.js (public environment variable).

### UI states implemented

- **Loading:** health skeletons, form submission spinner, upload percentage, verification pipeline indicator with elapsed time, results skeleton.
- **Empty:** no result in session, no annotated preview, no field comparisons, no discrepancies, no visual anomalies.
- **Success:** issuance response with certificate ID/signature/payload/PDF download; verification report with status indicators.
- **Error:** client upload validation, API error envelope, network/timeout guidance, retry actions.

---

## Demo and session data

### Dashboard, history, and profile

`lib/mock-dashboard.ts` contains **synthetic, clearly labelled demo values** used only because the proposed API contract has no metrics/history/account endpoints. The dashboard, verification-history ledger, and demo profile display persistent “Demo data” / “Demo profile” badges and explanatory notices. Backend health on those pages is live. The dashboard’s verification overview breaks down Authentic, Tampered or suspicious, and Verification failed outcomes and states that the categories are illustrative.

### Verification results

The contract has no result-retrieval (`GET /verifications/{id}`) or persistent history endpoint. To make the results page navigable without inventing an API:

- the latest real `POST /documents/verify` response is held in module memory;
- it is also written to `sessionStorage` when it fits;
- if the annotated preview base64 exceeds quota, the preview is omitted from storage and the textual report is retained;
- clearing the result removes it from both stores.

This is **session state only**, not an audit log. Refresh/new tab behaviour should be treated accordingly.

---

## Contract items that need agreement

These are deliberately not invented in the frontend; they need confirmation from the backend/crypto and OCR/forensics owners before integration sign-off:

1. **Dashboard history/metrics API** — no endpoint exists for totals or recent activity. Dashboard and history values remain demo-labelled.
2. **Result retrieval / audit history** — no `GET` endpoint exists, so results are session-only.
3. **Nullability on failure paths** — the monolithic example response shows `signed_payload` and `annotated_preview` populated. The client treats them as nullable when no QR/region exists. Please confirm.
4. **`visual_anomalies` item shape** — the contract example only shows `[]`. The frontend permissively displays `code`, `severity`, `field`, `description`, and `bounding_box` when present.
5. **`discrepancy.severity` enum** — not enumerated in the contract. The UI maps `low`/`medium`/`high`/`critical` when present and falls back safely.
6. **`signature_check.signature_valid` when `status` is `not_checked`** — the UI assumes a boolean may still be present. Confirm whether this should be nullable/omitted.
7. **Large binary transport** — issuance returns `pdf_base64`; verification returns `image_base64`. A download/preview URL may be preferable for large documents. Current UI supports base64 as documented.
8. **Auth/rate limiting** — not in the proposed contract and not implemented in the UI.

Changes to these items should update `docs/API_CONTRACT.md` and be coordinated across all three owners.

---

## Verification and quality

Commands run successfully in this workspace:

```bash
npm run lint
npm run typecheck
npm run build
```

Build output: all five primary application routes, the results sub-route, and the not-found route are prerendered as static content.

UI/UX characteristics:

- dark navy sidebar with a light neutral workspace and cyan/teal primary accent;
- responsive sidebar with mobile drawer, Escape-to-close, and scroll lock;
- demo profile menu in the topbar linked to Settings;
- semantic headings, labelled form controls, error associations (`aria-invalid`, `aria-describedby`), table captions/scopes, and live regions;
- visible focus rings and reduced-motion support;
- no external font or image network dependency at build time.

---

## Intentionally out of scope

- Ed25519 signing/verification in the frontend
- QR decoding, PDF parsing, OCR, or forensic computation
- Persistent verification history or user accounts
- Mocked verification success paths
- Changes outside `frontend/`
