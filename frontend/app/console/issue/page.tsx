import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  FileSignature,
  KeyRound,
  QrCode,
  ScanSearch,
  ShieldCheck,
} from "lucide-react";

import { RoleRouteGuard } from "@/components/auth/role-guard";
import { CertificateForm } from "@/components/issue/certificate-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { API_ISSUE_PATH } from "@/lib/api";

export const metadata: Metadata = {
  title: "Issue certificate",
};

const pipeline = [
  {
    icon: FileSignature,
    title: "Validate structured fields",
    description:
      "The form mirrors the documented request rules: lengths, registration format, and ISO issue date.",
  },
  {
    icon: KeyRound,
    title: "Canonicalize & sign",
    description:
      "The backend serializes sorted UTF-8 JSON and signs it with the issuer's Ed25519 private key.",
  },
  {
    icon: QrCode,
    title: "Embed QR & render PDF",
    description:
      "The signed envelope is embedded in a QR code inside the generated certificate PDF.",
  },
];

export default function IssueCertificatePage() {
  return (
    <RoleRouteGuard allowedRole="issuer">
      <div className="space-y-6">
      <PageHeader
        eyebrow="Issuance"
        title="Issue a signed certificate"
        description="Enter structured academic record data. The backend canonicalizes the payload, signs it with Ed25519, embeds the signed envelope in a QR code, and returns a downloadable PDF."
        actions={
          <Link
            href="/console/verify"
            className={buttonVariants({ variant: "secondary", size: "md" })}
          >
            <ScanSearch className="h-4 w-4" aria-hidden="true" />
            Verify a document
          </Link>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <CertificateForm />

        <aside className="space-y-5 xl:sticky xl:top-24">
          <Card>
            <CardHeader
              title="Issuance pipeline"
              description="Cryptography and document rendering stay server-side."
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
            <CardHeader
              title="Contract facts"
              description="From the proposed API specification."
            />
            <CardContent className="space-y-3">
              <ContractRow label="Endpoint" value={`POST ${API_ISSUE_PATH}`} mono />
              <ContractRow label="Content type" value="application/json" mono />
              <ContractRow label="Success" value="201 Created" />
              <ContractRow label="Errors" value="{ error, request_id }" mono />
              <ContractRow label="Signing" value="Backend-only Ed25519" />
            </CardContent>
          </Card>

          <Alert variant="warning" title="Integration placeholder">
            The FastAPI issuance endpoint is being implemented separately. If it
            is unavailable, this form reports the API error. It never fabricates
            a successful issuance response, signature, or PDF.
            <div className="mt-3">
              <Link
                href="/console/verify"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 hover:text-amber-900"
              >
                Go to verification
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </Alert>

          <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface/60 p-3.5">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-primary/80"
              aria-hidden="true"
            />
            <p className="text-[11px] leading-relaxed text-muted-2">
              The frontend does not implement cryptography or OCR. It only sends
              structured data and renders the backend response.
            </p>
          </div>
        </aside>
      </div>
    </div>
    </RoleRouteGuard>
  );
}

function ContractRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[11px] text-muted-2">{label}</span>
      <span
        className={
          mono
            ? "break-all text-right font-mono text-[10px] text-foreground"
            : "text-right text-[11px] text-foreground"
        }
      >
        {value}
      </span>
    </div>
  );
}
