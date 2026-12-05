import type { Metadata } from "next";

import { RoleRouteGuard } from "@/components/auth/role-guard";
import { TemplatesGallery } from "@/components/templates/templates-gallery";

export const metadata: Metadata = {
  title: "Certificate templates",
};

export default function ConsoleCertificateTemplatesPage() {
  return (
    <RoleRouteGuard allowedRole="issuer">
      <TemplatesGallery />
    </RoleRouteGuard>
  );
}
