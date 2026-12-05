import type { OverallStatus } from "@/lib/contracts";

/**
 * Seeded workspace data used when Demo mode is enabled in the user menu.
 * Developer note: The proposed API contract does not yet define dashboard
 * aggregate metrics, persisted history, or user-account endpoints; these
 * records support UI review without touching live verification calls.
 *
 * The signed-in administrator (Aarav Sharma) is kept distinct from student records.
 */

export interface DashboardTotals {
  totalIssued: number;
  totalVerified: number;
  authentic: number;
  tampered: number;
  unverifiable: number;
  needsReview: number;
}

export interface WeeklyVolumePoint {
  day: string;
  count: number;
}

export interface DemoActivityItem {
  id: string;
  documentId: string;
  studentName: string;
  documentType: string;
  status: OverallStatus;
  reason?: string;
  dateLabel: string;
  timeLabel: string;
  fileName: string;
  issuer: string;
  verificationId: string;
}

export interface DemoUser {
  name: string;
  email: string;
  initials: string;
  role: string;
  institution: string;
}

export const DASHBOARD_DEMO_TOTALS: DashboardTotals = {
  totalIssued: 1_860,
  totalVerified: 1_284,
  authentic: 1_142,
  tampered: 68,
  unverifiable: 42,
  needsReview: 32,
};

export const DASHBOARD_DEMO_WEEKLY_VOLUME: WeeklyVolumePoint[] = [
  { day: "Mon", count: 148 },
  { day: "Tue", count: 176 },
  { day: "Wed", count: 162 },
  { day: "Thu", count: 211 },
  { day: "Fri", count: 189 },
  { day: "Sat", count: 228 },
  { day: "Sun", count: 170 },
];

export const DASHBOARD_DEMO_ACTIVITY: DemoActivityItem[] = [
  {
    id: "DEMO-VER-1048",
    documentId: "CERT-2026-8F3A1C",
    studentName: "Priya Nair",
    documentType: "Degree certificate",
    status: "verified",
    dateLabel: "Dec 05, 2026",
    timeLabel: "10:42",
    fileName: "CERT-2026-8F3A1C.pdf",
    issuer: "Zero-Bytes Institute of Technology",
    verificationId: "ver_01JDEMO1048",
  },
  {
    id: "DEMO-VER-1047",
    documentId: "CERT-2026-71D4B2",
    studentName: "Meera Iyer",
    documentType: "Academic transcript",
    status: "discrepancy_detected",
    reason: "Content mismatch",
    dateLabel: "Dec 05, 2026",
    timeLabel: "10:31",
    fileName: "degree-scan-final.pdf",
    issuer: "Zero-Bytes Institute of Technology",
    verificationId: "ver_01JDEMO1047",
  },
  {
    id: "DEMO-VER-1046",
    documentId: "CERT-2026-35A9E7",
    studentName: "Rohan Nair",
    documentType: "Degree certificate",
    status: "signature_invalid",
    reason: "Signature invalid",
    dateLabel: "Dec 05, 2026",
    timeLabel: "10:16",
    fileName: "rohan-nair-certificate.pdf",
    issuer: "Unknown issuer",
    verificationId: "ver_01JDEMO1046",
  },
  {
    id: "DEMO-VER-1045",
    documentId: "CERT-2026-9C62F0",
    studentName: "Sana Kapoor",
    documentType: "Diploma",
    status: "qr_unreadable",
    reason: "QR unreadable",
    dateLabel: "Dec 05, 2026",
    timeLabel: "10:02",
    fileName: "certificate-copy.jpg",
    issuer: "Not decoded",
    verificationId: "ver_01JDEMO1045",
  },
  {
    id: "DEMO-VER-1044",
    documentId: "CERT-2026-4C11B9",
    studentName: "Dev Patel",
    documentType: "Degree certificate",
    status: "verified",
    dateLabel: "Dec 05, 2026",
    timeLabel: "09:47",
    fileName: "CERT-2026-4C11B9.pdf",
    issuer: "Zero-Bytes Institute of Technology",
    verificationId: "ver_01JDEMO1044",
  },
  {
    id: "DEMO-VER-1043",
    documentId: "CERT-2026-2E87D1",
    studentName: "Ishaan Rao",
    documentType: "Convocation record",
    status: "visual_anomaly_review",
    reason: "Visual anomaly",
    dateLabel: "Dec 05, 2026",
    timeLabel: "09:28",
    fileName: "convocation-record.png",
    issuer: "Zero-Bytes Institute of Technology",
    verificationId: "ver_01JDEMO1043",
  },
  {
    id: "DEMO-VER-1042",
    documentId: "CERT-2026-B80A34",
    studentName: "Ananya Menon",
    documentType: "Academic transcript",
    status: "verified",
    dateLabel: "Dec 04, 2026",
    timeLabel: "17:52",
    fileName: "ananya-menon-transcript.pdf",
    issuer: "Zero-Bytes Institute of Technology",
    verificationId: "ver_01JDEMO1042",
  },
  {
    id: "DEMO-VER-1041",
    documentId: "CERT-2026-5F19C8",
    studentName: "Kabir Shah",
    documentType: "ID credential",
    status: "discrepancy_detected",
    reason: "Content mismatch",
    dateLabel: "Dec 04, 2026",
    timeLabel: "16:35",
    fileName: "student-id-kabir.jpg",
    issuer: "Zero-Bytes Institute of Technology",
    verificationId: "ver_01JDEMO1041",
  },
];

export const DEMO_USER: DemoUser = {
  name: "Aarav Sharma",
  email: "aarav.sharma@zero-bytes.demo",
  initials: "AS",
  role: "Institution administrator",
  institution: "Zero-Bytes Institute of Technology",
};
