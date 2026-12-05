export const CERTIFICATE_TEMPLATE_IDS = [
  "classic-academic",
  "modern-minimal",
  "event-participation",
  "premium-achievement",
] as const;

export type CertificateTemplateId = (typeof CERTIFICATE_TEMPLATE_IDS)[number];

export interface CertificateTemplateMeta {
  id: CertificateTemplateId;
  name: string;
  category: string;
  tagline: string;
  description: string;
  recommendedFor: string;
  palette: [string, string, string];
}

export interface CertificatePreviewData {
  institutionName: string;
  institutionLogoUrl?: string | null;
  certificateTitle: string;
  studentName: string;
  courseOrEventName: string;
  gradeOrAchievement: string;
  issueDate: string;
  documentId: string;
  signatoryName: string;
  signatoryDesignation: string;
  /**
   * Base64 PNG of the real backend-generated QR code when issued, or null for
   * unverified sample previews.
   */
  qrImageBase64?: string | null;
  /** True only when rendered from a real backend issuance response. */
  isBackendIssued?: boolean;
}

export const CERTIFICATE_TEMPLATES: CertificateTemplateMeta[] = [
  {
    id: "classic-academic",
    name: "Classic Academic",
    category: "University & Degree",
    tagline: "Ivory parchment with ornate gold double borders",
    description:
      "Traditional institutional layout featuring serif typography, ornamental gold corner framing, crest placeholder, and formal signatory block.",
    recommendedFor: "Degrees, diplomas, and convocation transcripts",
    palette: ["#FFFDF8", "#B6892F", "#1E293B"],
  },
  {
    id: "modern-minimal",
    name: "Modern Minimal",
    category: "Corporate & EdTech",
    tagline: "Crisp white canvas with deep navy architectural accents",
    description:
      "Clean geometric hierarchy with a navy structural accent bar, contemporary sans-serif typography, and structured credential metadata.",
    recommendedFor: "Bootcamps, micro-credentials, and professional programs",
    palette: ["#FFFFFF", "#0F2744", "#475569"],
  },
  {
    id: "event-participation",
    name: "Event Participation",
    category: "Hackathons & Workshops",
    tagline: "Dynamic blue geometric framing for campus events",
    description:
      "Vibrant cobalt and sky-blue geometric corner accents designed for hackathons, technical workshops, symposia, and student club events.",
    recommendedFor: "Hackathons, seminars, and student chapter events",
    palette: ["#F8FBFF", "#1D4ED8", "#0EA5E9"],
  },
  {
    id: "premium-achievement",
    name: "Premium Achievement",
    category: "Honors & Distinction",
    tagline: "Deep midnight navy with metallic gold foil styling",
    description:
      "Executive award-style dark navy certificate accented with gold borders, an honor seal emblem, and high-contrast ivory typography.",
    recommendedFor: "Dean's list, merit scholarships, and competition winners",
    palette: ["#0B162A", "#D4AF37", "#F8FAFC"],
  },
];

export const SAMPLE_ACADEMIC_PREVIEW: CertificatePreviewData = {
  institutionName: "Zero-Bytes Institute of Technology",
  certificateTitle: "Certificate of Academic Achievement",
  studentName: "Aarav Sharma",
  courseOrEventName: "Bachelor of Technology — Computer Science",
  gradeOrAchievement: "9.14 CGPA (First Class with Distinction)",
  issueDate: "2026-05-15",
  documentId: "CERT-2026-SAMPLE",
  signatoryName: "Dr. Meera Nair",
  signatoryDesignation: "Dean of Academic Affairs",
  qrImageBase64: null,
  isBackendIssued: false,
};

export const SAMPLE_EVENT_PREVIEW: CertificatePreviewData = {
  institutionName: "Zero-Bytes Institute of Technology",
  certificateTitle: "Certificate of Participation",
  studentName: "Ananya Deshmukh",
  courseOrEventName: "National AI & Security Hackathon 2026",
  gradeOrAchievement: "Finalist — Top 5 Teams",
  issueDate: "2026-05-15",
  documentId: "CERT-2026-EVENT01",
  signatoryName: "Prof. Vikram Kulkarni",
  signatoryDesignation: "Faculty Coordinator, Innovation Cell",
  qrImageBase64: null,
  isBackendIssued: false,
};

const TEMPLATE_STORAGE_KEY = "docuproof:selected-template";

export function isCertificateTemplateId(
  value: unknown,
): value is CertificateTemplateId {
  return (
    typeof value === "string" &&
    (CERTIFICATE_TEMPLATE_IDS as readonly string[]).includes(value)
  );
}

export function getTemplateMeta(
  id: CertificateTemplateId,
): CertificateTemplateMeta {
  return (
    CERTIFICATE_TEMPLATES.find((template) => template.id === id) ??
    CERTIFICATE_TEMPLATES[0]
  );
}

export function saveSelectedTemplateId(id: CertificateTemplateId): void {
  if (typeof window === "undefined" || !("sessionStorage" in window)) return;
  try {
    window.sessionStorage.setItem(TEMPLATE_STORAGE_KEY, id);
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

export function loadSelectedTemplateId(): CertificateTemplateId {
  if (typeof window === "undefined" || !("sessionStorage" in window)) {
    return "classic-academic";
  }
  try {
    const raw = window.sessionStorage.getItem(TEMPLATE_STORAGE_KEY);
    return isCertificateTemplateId(raw) ? raw : "classic-academic";
  } catch {
    return "classic-academic";
  }
}
