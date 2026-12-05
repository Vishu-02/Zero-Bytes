import type { Metadata } from "next";
import Link from "next/link";
import {
  FileCheck2,
  FileSearch,
  FileUp,
  KeyRound,
  ListChecks,
  LockKeyhole,
  QrCode,
} from "lucide-react";

import { RoleRouteGuard } from "@/components/auth/role-guard";
import { DocumentUploader } from "@/components/verify/document-uploader";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { API_VERIFY_PATH, VERIFY_TIMEOUT_MS } from "@/lib/api";
import { MAX_UPLOAD_LABEL } from "@/lib/upload";

export const metadata: Metadata = {
  title: "Verify document",
};

const pipeline = [
  {
    icon: QrCode,
    title: "QR decode",
    description:
      "The backend rasterizes the document and decodes the embedded signed envelope.",
  },
  {
    icon: KeyRound,
    title: "Signature verify",
    description:
      "Ed25519 verification runs before any payload value is treated as trusted.",
  },
  {
    icon: FileSearch,
    title: "Visible-text extraction",
    description:
      "PyMuPDF and Tesseract OCR extract visible text with bounding boxes.",
  },
  {
    icon: ListChecks,
    title: "Forensic comparison",
    description:
      "Signed fields are compared with visible content and discrepancies are reported.",
  },
];

export default function VerifyDocumentPage() {
  return (
    <RoleRouteGuard allowedRole="verifier">
      <div className="space-y-6">
      <PageHeader
        eyebrow="Verification"
        title="Verify a document"
        description="Upload a certificate PDF or image. DocuProof checks the embedded QR signature and independently compares the signed payload with the visible document content."
        actions={
          <Link
            href="/console/verify/results"
            className={buttonVariants({ variant: "secondary", size: "md" })}
          >
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            View last result
          </Link>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <DocumentUploader />

        <aside className="space-y-5 xl:sticky xl:top-24">
          <Card>
            <CardHeader
              title="Verification pipeline"
              description="Every check runs on the FastAPI backend."
              action={<Badge variant="neutral">Ed25519</Badge>}
            />
            <CardContent>
              <ol className="space-y-4">
                {pipeline.map((step, index) => {
                  const Icon = step.icon;
                  const isLast = index === pipeline.length - 1;

                  return (
                    <li key={step.title} className="relative flex gap-3">
                      {!isLast ? (
                        <span
                          className="absolute left-[15px] top-9 h-[calc(100%-4px)] w-px bg-border"
                          aria-hidden="true"
                        />
                      ) : null}
                      <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-primary">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-foreground">
                          {index + 1}. {step.title}
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-muted-2">
                          {step.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Upload requirements" />
            <CardContent className="space-y-3">
              <div className="flex items-start gap-2.5">
                <FileUp
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary/80"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-medium text-foreground">
                    PDF, PNG, JPG or JPEG
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-2">
                    Maximum size {MAX_UPLOAD_LABEL}. The backend verifies file
                    extension, MIME type, and magic bytes.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <LockKeyhole
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary/80"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-medium text-foreground">
                    Ephemeral processing
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-2">
                    Files are written to a generated temporary path and deleted
                    after analysis.
                  </p>
                </div>
              </div>
              <div className="rounded-lg border border-border bg-surface-2/50 px-3 py-2">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted-2">
                  API timeout
                </p>
                <p className="mt-1 font-mono text-[11px] text-foreground">
                  {VERIFY_TIMEOUT_MS / 1_000}s client timeout · {API_VERIFY_PATH}
                </p>
              </div>
            </CardContent>
          </Card>

          <Alert variant="warning" title="Integration placeholder">
            This uploader posts to the documented verification endpoint only. If
            the backend is unavailable or returns an error, the UI displays that
            error. It never shows a mocked verification outcome.
          </Alert>

          <Alert variant="info" title="Results are session-only">
            The proposed contract has no result-retrieval or history endpoint
            yet. The last response is held in this browser session so you can
            review the report after navigating to the results page.
          </Alert>
        </aside>
      </div>
    </div>
    </RoleRouteGuard>
  );
}
