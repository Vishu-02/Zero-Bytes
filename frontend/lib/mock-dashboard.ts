import type { OverallStatus } from "@/lib/contracts";

/**
 * ⚠️ ILLUSTRATIVE DEMO DATA — NOT VERIFICATION RESULTS.
 *
 * The proposed API contract does not include a dashboard metrics or history
 * endpoint. These values exist only so the dashboard UI can be developed and
 * reviewed. They must be replaced with a real aggregate/history API (or an
 * agreed persistence design) before the dashboard is presented as live data.
 */

export interface DashboardTotals {
  totalVerified: number;
  authentic: number;
  suspicious: number;
  reviewQueue: number;
}

export interface WeeklyVolumePoint {
  day: string;
  count: number;
}

export interface DemoActivityItem {
  id: string;
  fileName: string;
  recipient: string;
  submittedLabel: string;
  status: OverallStatus;
}

export const DASHBOARD_DEMO_TOTALS: DashboardTotals = {
  totalVerified: 1_284,
  authentic: 1_142,
  suspicious: 92,
  reviewQueue: 50,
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
    fileName: "CERT-2026-8F3A1C.pdf",
    recipient: "Aarav Sharma",
    submittedLabel: "2 min ago",
    status: "verified",
  },
  {
    id: "DEMO-VER-1047",
    fileName: "degree-scan-final.pdf",
    recipient: "Meera Iyer",
    submittedLabel: "11 min ago",
    status: "discrepancy_detected",
  },
  {
    id: "DEMO-VER-1046",
    fileName: "transcript_2026.pdf",
    recipient: "Rohan Nair",
    submittedLabel: "26 min ago",
    status: "signature_invalid",
  },
  {
    id: "DEMO-VER-1045",
    fileName: "certificate-copy.jpg",
    recipient: "Sana Kapoor",
    submittedLabel: "42 min ago",
    status: "qr_unreadable",
  },
  {
    id: "DEMO-VER-1044",
    fileName: "CERT-2026-4C11B9.pdf",
    recipient: "Dev Patel",
    submittedLabel: "1 hr ago",
    status: "verified",
  },
  {
    id: "DEMO-VER-1043",
    fileName: "convocation-record.png",
    recipient: "Ishaan Rao",
    submittedLabel: "1 hr ago",
    status: "visual_anomaly_review",
  },
];

export const DASHBOARD_DEMO_NOTE =
  "Dashboard metrics and recent activity are clearly labelled demo data. The proposed API contract has no dashboard history endpoint yet.";
