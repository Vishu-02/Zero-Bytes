import type { Metadata } from "next";

import { ResultsView } from "@/components/results/results-view";

export const metadata: Metadata = {
  title: "Verification results",
};

export default function VerificationResultsPage() {
  return <ResultsView />;
}
