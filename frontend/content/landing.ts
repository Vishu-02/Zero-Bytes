/**
 * Single source of truth for every word on the landing page.
 *
 * Rename the product by editing `site.name` and `site.tagline`. Every
 * component reads from this file, so no marketing copy is duplicated in JSX.
 */

const fallbackSiteUrl = "http://localhost:3000";

export const site = {
  name: "DocuProof",
  team: "Zero-Bytes",
  descriptor: "Cryptographic document authentication",
  tagline: "Prove every document is real.",
  description:
    "Issue certificates with a cryptographic seal. Verify any copy in seconds. Edited documents fail automatically.",
  hackathon: "PS 04 · Digital Identity & Document Authenticity",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? fallbackSiteUrl,
  githubUrl: "https://github.com/viveksingaraddi/Zero-Bytes",
  docsUrl: "https://github.com/viveksingaraddi/Zero-Bytes/tree/main/docs",
  contactUrl: "https://github.com/viveksingaraddi/Zero-Bytes/issues",
  copyright: "© 2026 Zero-Bytes",
} as const;

export const a11y = {
  skipToContent: "Skip to content",
  primaryNav: "Primary navigation",
  mobileNav: "Mobile navigation",
  openMenu: "Open navigation menu",
  closeMenu: "Close navigation menu",
  themeToggle: "Toggle color theme",
  switchToLight: "Switch to light theme",
  switchToDark: "Switch to dark theme",
  footerNav: "Footer navigation",
  externalLink: "Opens in a new tab",
  certificatePreview: "Example of a signed DocuProof certificate",
  demoCertificate: "Interactive sample certificate",
  gradeField: "Certificate grade — edit to tamper with the demo",
  verificationStatus: "Live verification status",
} as const;

export const nav = {
  links: [
    { label: "How it works", href: "#how-it-works" },
    { label: "For issuers", href: "#for-issuers" },
    { label: "For verifiers", href: "#for-verifiers" },
    { label: "Security", href: "#security" },
    { label: "FAQ", href: "#faq" },
  ],
  signIn: { label: "Sign in", href: "/console" },
  demo: { label: "Try the demo", href: "/console/verify" },
} as const;

export const hero = {
  eyebrow: "Cryptographic document authentication",
  titleLead: "Prove every document is",
  titleAccent: "real.",
  subhead:
    "Issue certificates with a cryptographic seal. Verify any copy in seconds. Edited documents fail automatically.",
  primaryCta: { label: "Verify a document", href: "/console/verify" },
  secondaryCta: { label: "Issue certificates", href: "/console/issue" },
  proofPoints: ["Ed25519 signatures", "SHA-256 manifests", "No account to verify"],
  previewLabel: "Live certificate preview",
  preview: {
    institution: "Northfield University",
    documentType: "Certificate of Completion",
    certifiedLine: "This certifies that",
    recipient: "Amara Okafor",
    program: "B.Sc. Computer Science",
    issueDateLabel: "Issued",
    issueDate: "18 May 2026",
    gradeLabel: "Grade",
    grade: "A",
    credentialLabel: "Credential",
    credentialId: "DP-2026-004182",
    sealLabel: "Scan to verify",
    signatureLabel: "Signed by the registrar",
    signatureAlgorithm: "Ed25519",
    hash: "sha256:8f3a9c2e…c91e",
    badgeTitle: "Authentic",
    badgeDetail: "Signature valid",
    badgeFooter: "SHA-256 manifest matches",
  },
} as const;

export const tamperDemo = {
  eyebrow: "Interactive demo",
  title: "Edit the grade. Watch the seal break.",
  description:
    "Every field is canonicalized and hashed. Change the grade and the live SHA-256 diverges from the signed manifest — exactly what verification catches.",
  certificate: {
    institution: "Northfield University",
    documentType: "Certificate of Completion",
    certifiedLine: "This certifies that",
    recipient: "Amara Okafor",
    program: "B.Sc. Computer Science",
    issueDateLabel: "Issued",
    issueDate: "18 May 2026",
    gradeLabel: "Grade",
    originalGrade: "A",
    gradeOptions: ["A", "A+", "B+", "B", "C"],
    credentialLabel: "Credential",
    credentialId: "DP-2026-004182",
    fields: [
      {
        key: "certificate_id",
        label: "Certificate ID",
        value: "DP-2026-004182",
        mono: true,
      },
      {
        key: "institution",
        label: "Institution",
        value: "Northfield University",
      },
      { key: "issue_date", label: "Issue date", value: "2026-05-18" },
      {
        key: "program",
        label: "Program",
        value: "B.Sc. Computer Science",
      },
      { key: "recipient", label: "Recipient", value: "Amara Okafor" },
    ],
  },
  resultLabel: "Verification result",
  authentic: {
    title: "Authentic",
    detail: "Signature valid · hash matches the signed manifest",
  },
  tampered: {
    title: "Tampered: hash mismatch",
    detail: "The visible grade no longer matches the signed payload",
  },
  expectedLabel: "Expected SHA-256",
  foundLabel: "Found SHA-256",
  manifestLabel: "Signed manifest",
  manifestHint: "Hashes are computed in your browser with Web Crypto.",
  hashPending: "Calculating…",
  hashUnavailable: "Web Crypto unavailable in this browser",
  reset: "Reset certificate",
  editHint: "Change the grade — the seal and hash update live.",
  authenticHint: "Every visible field matches the signed manifest.",
  tamperedHint:
    "The signature still validates the original payload. The mismatch is the point: the visible grade no longer matches what was signed.",
  conservativeNote:
    "Demo values only. No real certificate, person, or institution is represented.",
} as const;

export const problem = {
  eyebrow: "The problem",
  title: "A PDF can look official and still be wrong.",
  description:
    "Three gaps make paper credentials hard to trust at scale. No statistics are needed to see them.",
  cards: [
    {
      icon: "file-warning",
      title: "Credentials are easy to doctor",
      body: "A name, grade, or date can be changed in a common PDF editor. The page still looks like the original.",
    },
    {
      icon: "qr-code",
      title: "A QR only protects its payload",
      body: "A valid QR signature proves the signed data inside it — not that the printed text on the page matches.",
    },
    {
      icon: "clock",
      title: "Manual checks do not scale",
      body: "Registrars and HR teams compare records by eye or trade emails, so verification is slow and inconsistent.",
    },
  ],
  note: "No external statistics are cited. These are the failure modes DocuProof is designed to catch.",
} as const;

export const howItWorks = {
  eyebrow: "How it works",
  title: "Three steps from issued to verified.",
  description:
    "Issuance produces a signed payload. Verification checks the signature and the visible document against it.",
  steps: [
    {
      number: "01",
      icon: "pen-tool",
      title: "Issue and sign",
      body: "An issuer submits a structured record. The signing service canonicalizes the fields and signs them with Ed25519.",
      detail: "Canonical JSON · Ed25519",
    },
    {
      number: "02",
      icon: "qr-code",
      title: "Seal with QR",
      body: "The signed envelope is embedded as a QR seal and rendered into the certificate PDF.",
      detail: "Signed envelope · PDF render",
    },
    {
      number: "03",
      icon: "scan",
      title: "Verify instantly",
      body: "A verifier scans or uploads a copy. DocuProof checks the hash and signature, then diffs signed fields against visible text.",
      detail: "Hash + signature · OCR diff",
    },
  ],
} as const;

export const audiences = {
  eyebrow: "Built for both sides",
  title: "One protocol. Two clear workflows.",
  description:
    "Issuers create proof. Verifiers consume it. Neither side has to trust a screenshot or a phone call.",
  columns: [
    {
      id: "for-issuers",
      icon: "building",
      label: "For issuers",
      title: "Issue once. Prove it forever.",
      description:
        "Keep your registrar workflow and add a cryptographic trail behind every certificate.",
      bullets: [
        {
          icon: "layers",
          title: "Bulk issuance",
          body: "Sign structured records in batches and render QR-sealed PDFs.",
        },
        {
          icon: "ban",
          title: "Revocation",
          body: "Mark a credential revoked so later checks return a clear status.",
        },
        {
          icon: "link",
          title: "Audit log",
          body: "Keep hash-chained records of issuance and verification events.",
        },
        {
          icon: "file-check",
          title: "Structured records",
          body: "Issue consistent certificates from one shared schema instead of loose templates.",
        },
      ],
      cta: { label: "Open issuer console", href: "/console/issue" },
    },
    {
      id: "for-verifiers",
      icon: "scan-eye",
      label: "For verifiers",
      title: "Check a copy without an account.",
      description:
        "Scan or upload a document, get a clear verdict, and see precisely which field failed.",
      bullets: [
        {
          icon: "zap",
          title: "Instant checks",
          body: "Validate a PDF or scan in seconds, without waiting in a manual queue.",
        },
        {
          icon: "user-check",
          title: "No account needed",
          body: "Anyone holding the document can verify it from a browser.",
        },
        {
          icon: "download",
          title: "Downloadable report",
          body: "Share a forensic summary with expected versus found values.",
        },
        {
          icon: "diff",
          title: "Field-level diff",
          body: "See exactly which visible field disagrees with the signed payload.",
        },
      ],
      cta: { label: "Verify a document", href: "/console/verify" },
    },
  ],
} as const;

export const security = {
  eyebrow: "Security by design",
  title: "The trust layer runs server-side.",
  description:
    "Private keys never reach the browser. Every verification checks cryptography first and visible content second.",
  items: [
    {
      icon: "key",
      title: "Server-side private keys",
      body: "Ed25519 private keys stay in the signing service and never appear in bundles, API responses, or QR payloads.",
    },
    {
      icon: "signature",
      title: "Ed25519 signatures",
      body: "Deterministic canonical JSON is signed per issuance, with a key ID for public-key lookup.",
    },
    {
      icon: "hash",
      title: "SHA-256 manifest hashing",
      body: "Every field is hashed into a manifest, so any change produces a different digest.",
    },
    {
      icon: "link",
      title: "Hash-chained audit log",
      body: "Issuance and verification events are chained so earlier records cannot be silently rewritten.",
    },
    {
      icon: "ban",
      title: "Revocation checks",
      body: "A valid signature is not enough — revoked credentials are rejected at verification time.",
    },
    {
      icon: "scan-eye",
      title: "OCR cross-check",
      body: "PyMuPDF and Tesseract extract visible text for a field-by-field comparison with the signed payload.",
    },
  ],
  diagram: {
    label: "Architecture",
    title: "From issuer to registry",
    description: "Five components, one verifiable path.",
    nodes: [
      {
        icon: "building",
        title: "Issuer",
        detail: "Structured record",
      },
      {
        icon: "key",
        title: "Signing service",
        detail: "Canonicalize + sign",
      },
      {
        icon: "qr-code",
        title: "QR / PDF",
        detail: "Signed envelope",
      },
      {
        icon: "scan",
        title: "Verifier",
        detail: "Hash + signature + OCR",
      },
      {
        icon: "database",
        title: "Registry",
        detail: "Public keys + revocation",
      },
    ],
    note: "Registry lookups and revocation checks happen server-side.",
  },
} as const;

export const useCases = {
  eyebrow: "Use cases",
  title: "Where proof of authenticity matters.",
  description:
    "Any workflow that moves a credential between an issuer and someone who needs to trust it.",
  cards: [
    {
      icon: "graduation",
      title: "Universities",
      body: "Issue transcripts and degree certificates that employers can verify without calling the registrar.",
    },
    {
      icon: "briefcase",
      title: "Employers and HR",
      body: "Confirm a candidate's credential and see which field, if any, failed the check.",
    },
    {
      icon: "search-check",
      title: "Background-verification firms",
      body: "Add cryptographic and visible-content checks to existing screening workflows.",
    },
    {
      icon: "landmark",
      title: "Government and licensing bodies",
      body: "Verify licenses and permits at the point of inspection with a clear audit trail.",
    },
  ],
} as const;

export const faq = {
  eyebrow: "FAQ",
  title: "Questions, answered.",
  description:
    "What happens when a document changes, a key is compromised, or a verifier has no account.",
  items: [
    {
      question: "What happens if someone edits the PDF?",
      answer:
        "The signature still validates the original signed payload, but the visible text is cross-checked against that payload. If the grade, name, or date was changed, the OCR comparison flags the field and the report shows the expected and found values.",
    },
    {
      question: "Can a certificate be revoked?",
      answer:
        "Yes. Issuers can mark a certificate as revoked. Verification checks the registry as part of the flow, so a revoked credential returns a clear revoked status even if its signature is cryptographically intact.",
    },
    {
      question: "Do verifiers need an account?",
      answer:
        "No. A verifier can scan or upload a document and receive a result without signing in. Issuers need an account to manage signing keys, templates, and revocation.",
    },
    {
      question: "Where are the private keys stored?",
      answer:
        "Ed25519 private keys stay server-side in the signing service. Only public keys are published for verification. Private keys never enter the browser bundle, an API response, or a QR payload.",
    },
  ],
} as const;

export const finalCta = {
  eyebrow: "Start with one document",
  title: "Make every copy provable.",
  body: "Sign a certificate, scan it, then try editing the grade in the demo. The mismatch is visible in seconds.",
  primaryCta: { label: "Open the console", href: "/console" },
  secondaryCta: { label: "Try the interactive demo", href: "#demo" },
} as const;

export const footer = {
  tagline:
    "Cryptographic document authentication for credentials that need to be trusted.",
  columns: [
    {
      title: "Product",
      links: [
        { label: "How it works", href: "#how-it-works" },
        { label: "Security", href: "#security" },
        { label: "FAQ", href: "#faq" },
        { label: "Console", href: "/console" },
      ],
    },
    {
      title: "Resources",
      links: [
        { label: "Docs", href: site.docsUrl, external: true },
        { label: "GitHub", href: site.githubUrl, external: true },
        { label: "Contact", href: site.contactUrl, external: true },
      ],
    },
    {
      title: "Team",
      links: [
        { label: "About Zero-Bytes", href: site.githubUrl, external: true },
        { label: "PS 04 hackathon", href: site.docsUrl, external: true },
        { label: "Verify a document", href: "/console/verify" },
      ],
    },
  ],
  legal:
    "DocuProof is a hackathon build. No production key material or real credentials are included.",
  builtBy: "Built by Zero-Bytes",
} as const;
