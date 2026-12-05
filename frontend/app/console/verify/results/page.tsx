import type { Metadata } from "next";

import { RoleRouteGuard } from "@/components/auth/role-guard";
import { ResultsView } from "@/components/results/results-view";

export const metadata: Metadata = {
  title: "Verification results",
};

export default function VerificationResultsPage() {
  return (
    <RoleRouteGuard allowedRole="verifier">
      <ResultsView />
    </RoleRouteGuard>
  );
}
