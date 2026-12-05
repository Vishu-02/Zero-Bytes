"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import Link from "next/link";
import {
  GraduationCap,
  LayoutTemplate,
  Sparkles,
  UserRound,
  type LucideIcon,
} from "lucide-react";

import { IssuanceResult } from "@/components/issue/issuance-result";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { FormField } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  DocuProofApiError,
  API_ISSUE_PATH,
  issueCertificate,
} from "@/lib/api";
import {
  CERTIFICATE_TEMPLATES,
  getTemplateMeta,
  isCertificateTemplateId,
  loadSelectedTemplateId,
  saveSelectedTemplateId,
  type CertificateTemplateId,
} from "@/lib/certificate-templates";
import type { IssueCertificateResponse } from "@/lib/contracts";
import {
  issueCertificateSchema,
  type IssueCertificateFormValues,
} from "@/lib/validation";

const EMPTY_VALUES: IssueCertificateFormValues = {
  recipient_name: "",
  student_id: "",
  institution_name: "",
  program_name: "",
  degree_or_credential: "",
  grade_or_score: "",
  issue_date: "",
  certificate_id: "",
};

const SAMPLE_VALUES: IssueCertificateFormValues = {
  recipient_name: "Priya Nair",
  student_id: "STU-2026-1042",
  institution_name: "Zero-Bytes Institute of Technology",
  program_name: "B.Tech Computer Science",
  degree_or_credential: "Bachelor of Technology",
  grade_or_score: "9.14 CGPA",
  issue_date: "2026-05-15",
  certificate_id: "",
};

export function CertificateForm() {
  const [selectedTemplate, setSelectedTemplate] =
    React.useState<CertificateTemplateId>("classic-academic");
  const [result, setResult] = React.useState<IssueCertificateResponse | null>(
    null,
  );
  const [apiError, setApiError] = React.useState<DocuProofApiError | null>(null);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = params.get("template");
      if (isCertificateTemplateId(fromQuery)) {
        setSelectedTemplate(fromQuery);
        saveSelectedTemplateId(fromQuery);
        return;
      }
      setSelectedTemplate(loadSelectedTemplateId());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function handleTemplateChange(id: CertificateTemplateId) {
    setSelectedTemplate(id);
    saveSelectedTemplateId(id);
  }

  const activeTemplateMeta = getTemplateMeta(selectedTemplate);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<IssueCertificateFormValues>({
    resolver: zodResolver(issueCertificateSchema),
    defaultValues: EMPTY_VALUES,
    mode: "onBlur",
  });

  async function onSubmit(values: IssueCertificateFormValues) {
    setApiError(null);
    setResult(null);

    try {
      const response = await issueCertificate({
        ...values,
        certificate_id: values.certificate_id?.trim() || undefined,
      });
      setResult(response);
      window.requestAnimationFrame(() => {
        document
          .getElementById("issuance-result")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } catch (error) {
      setApiError(
        error instanceof DocuProofApiError
          ? error
          : new DocuProofApiError({
              code: "UNEXPECTED_ERROR",
              message:
                "An unexpected error occurred while issuing the certificate.",
              kind: "unknown",
            }),
      );
    }
  }

  function handleReset() {
    reset(EMPTY_VALUES);
    setResult(null);
    setApiError(null);
  }

  function handleFillSample() {
    reset(SAMPLE_VALUES);
    setResult(null);
    setApiError(null);
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Certificate details"
          description="The backend signs the canonical payload and renders the QR-embedded PDF. This browser never handles private keys."
          action={<Badge variant="brand">POST {API_ISSUE_PATH}</Badge>}
        />
        <CardContent>
          <div className="mb-6 flex flex-col gap-3 rounded-xl border border-border bg-surface-2/50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <LayoutTemplate
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Visual template: {activeTemplateMeta.name}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-2">
                  Controls visual presentation only — the signed Ed25519
                  canonical payload is unchanged.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {CERTIFICATE_TEMPLATES.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => handleTemplateChange(template.id)}
                  className={
                    template.id === selectedTemplate
                      ? "rounded-lg bg-primary px-2.5 py-1 text-[11px] font-medium text-white"
                      : "rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-muted hover:text-foreground"
                  }
                >
                  {template.name}
                </button>
              ))}
              <Link
                href="/console/templates"
                className="ml-1 text-[11px] font-medium text-primary hover:underline"
              >
                Preview all
              </Link>
            </div>
          </div>

          <form
            id="issue-certificate-form"
            noValidate
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-7"
          >
            <fieldset className="space-y-4">
              <legend className="sr-only">Recipient and institution</legend>
              <SectionHeading
                icon={UserRound}
                title="Recipient & institution"
                description="Identity details that will appear in the signed payload."
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Student name"
                  htmlFor="recipient_name"
                  required
                  error={errors.recipient_name?.message}
                >
                  <Input
                    id="recipient_name"
                    placeholder="e.g. Priya Nair"
                    autoComplete="name"
                    aria-invalid={Boolean(errors.recipient_name)}
                    aria-describedby={
                      errors.recipient_name
                        ? "recipient_name-error"
                        : undefined
                    }
                    {...register("recipient_name")}
                  />
                </FormField>

                <FormField
                  label="Registration number"
                  htmlFor="student_id"
                  required
                  hint="letters, numbers, - or _"
                  error={errors.student_id?.message}
                >
                  <Input
                    id="student_id"
                    placeholder="e.g. STU-2026-1042"
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={Boolean(errors.student_id)}
                    aria-describedby={
                      errors.student_id ? "student_id-error" : undefined
                    }
                    {...register("student_id")}
                  />
                </FormField>

                <FormField
                  label="Institution name"
                  htmlFor="institution_name"
                  required
                  className="sm:col-span-2"
                  error={errors.institution_name?.message}
                >
                  <Input
                    id="institution_name"
                    placeholder="e.g. Zero-Bytes Institute of Technology"
                    autoComplete="organization"
                    aria-invalid={Boolean(errors.institution_name)}
                    aria-describedby={
                      errors.institution_name
                        ? "institution_name-error"
                        : undefined
                    }
                    {...register("institution_name")}
                  />
                </FormField>
              </div>
            </fieldset>

            <fieldset className="space-y-4">
              <legend className="sr-only">Course and result</legend>
              <SectionHeading
                icon={GraduationCap}
                title="Course & result"
                description="Program, credential, grade, and issue date for the certificate."
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Course / program"
                  htmlFor="program_name"
                  required
                  error={errors.program_name?.message}
                >
                  <Input
                    id="program_name"
                    placeholder="e.g. B.Tech Computer Science"
                    autoComplete="off"
                    aria-invalid={Boolean(errors.program_name)}
                    aria-describedby={
                      errors.program_name ? "program_name-error" : undefined
                    }
                    {...register("program_name")}
                  />
                </FormField>

                <FormField
                  label="Degree / credential"
                  htmlFor="degree_or_credential"
                  required
                  error={errors.degree_or_credential?.message}
                >
                  <Input
                    id="degree_or_credential"
                    placeholder="e.g. Bachelor of Technology"
                    autoComplete="off"
                    aria-invalid={Boolean(errors.degree_or_credential)}
                    aria-describedby={
                      errors.degree_or_credential
                        ? "degree_or_credential-error"
                        : undefined
                    }
                    {...register("degree_or_credential")}
                  />
                </FormField>

                <FormField
                  label="Grade / result"
                  htmlFor="grade_or_score"
                  required
                  error={errors.grade_or_score?.message}
                >
                  <Input
                    id="grade_or_score"
                    placeholder="e.g. 9.14 CGPA"
                    autoComplete="off"
                    aria-invalid={Boolean(errors.grade_or_score)}
                    aria-describedby={
                      errors.grade_or_score
                        ? "grade_or_score-error"
                        : undefined
                    }
                    {...register("grade_or_score")}
                  />
                </FormField>

                <FormField
                  label="Issue date"
                  htmlFor="issue_date"
                  required
                  error={errors.issue_date?.message}
                >
                  <Input
                    id="issue_date"
                    type="date"
                    aria-invalid={Boolean(errors.issue_date)}
                    aria-describedby={
                      errors.issue_date ? "issue_date-error" : undefined
                    }
                    {...register("issue_date")}
                  />
                </FormField>

                <FormField
                  label="Certificate ID"
                  htmlFor="certificate_id"
                  hint="optional"
                  className="sm:col-span-2"
                  error={errors.certificate_id?.message}
                >
                  <Input
                    id="certificate_id"
                    placeholder="Leave blank to let the backend generate CERT-2026-XXXXXX"
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={Boolean(errors.certificate_id)}
                    aria-describedby={
                      errors.certificate_id
                        ? "certificate_id-error"
                        : undefined
                    }
                    {...register("certificate_id")}
                  />
                </FormField>
              </div>
            </fieldset>

            {apiError ? (
              <Alert variant="error" title="Certificate could not be issued">
                <p>{apiError.message}</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <Badge variant="danger">{apiError.code}</Badge>
                  {apiError.status ? (
                    <Badge variant="neutral">HTTP {apiError.status}</Badge>
                  ) : null}
                  {apiError.requestId ? (
                    <Badge variant="neutral">
                      Request {apiError.requestId}
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-2 text-[11px] text-muted-2">
                  No certificate was issued. The UI only displays responses
                  returned by the documented API endpoint.
                </p>
              </Alert>
            ) : null}
          </form>
        </CardContent>

        <CardFooter className="flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleFillSample}
              disabled={isSubmitting}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Fill synthetic sample
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
              disabled={isSubmitting}
            >
              Reset
            </Button>
          </div>

          <div className="flex items-center gap-3">
            <p className="hidden text-[11px] text-muted-2 sm:block">
              <span className="text-primary">*</span> Required fields
            </p>
            <Button
              type="submit"
              form="issue-certificate-form"
              loading={isSubmitting}
              size="lg"
            >
              {isSubmitting ? "Requesting signature…" : "Issue & sign certificate"}
            </Button>
          </div>
        </CardFooter>
      </Card>

      {result ? (
        <IssuanceResult result={result} templateId={selectedTemplate} />
      ) : null}
    </div>
  );
}

function SectionHeading({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3 border-b border-border pb-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-primary">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="mt-0.5 text-[11px] leading-relaxed text-muted-2">
          {description}
        </p>
      </div>
    </div>
  );
}
