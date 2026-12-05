import type { Metadata } from "next";

import { TemplatesGallery } from "@/components/templates/templates-gallery";

export const metadata: Metadata = {
  title: "Certificate templates",
};

export default function CertificateTemplatesPage() {
  return <TemplatesGallery />;
}
