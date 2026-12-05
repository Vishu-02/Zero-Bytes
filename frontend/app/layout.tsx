import type { Metadata, Viewport } from "next";

import "./globals.css";
import { AppShell } from "@/components/layout/app-shell";
import { ApiHealthProvider } from "@/components/providers/api-health-provider";

export const metadata: Metadata = {
  title: {
    default: "DocuProof — Document Authenticity Console",
    template: "%s · DocuProof",
  },
  description:
    "DocuProof by Zero-Bytes: issue cryptographically signed certificates and verify cryptographic validity, visible content, and forensic discrepancies.",
  applicationName: "DocuProof",
  keywords: [
    "document authenticity",
    "certificate verification",
    "Ed25519",
    "forensic report",
    "DocuProof",
    "Zero-Bytes",
  ],
  authors: [{ name: "Zero-Bytes" }],
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#f5f7fb",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className="h-full antialiased">
      <body className="min-h-full">
        <ApiHealthProvider>
          <AppShell>{children}</AppShell>
        </ApiHealthProvider>
      </body>
    </html>
  );
}
