"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  LayoutTemplate,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

import {
  CertificateCanvas,
  CertificateThumbnail,
} from "@/components/templates/certificate-canvas";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import {
  CERTIFICATE_TEMPLATES,
  SAMPLE_ACADEMIC_PREVIEW,
  SAMPLE_EVENT_PREVIEW,
  getTemplateMeta,
  loadSelectedTemplateId,
  saveSelectedTemplateId,
  type CertificatePreviewData,
  type CertificateTemplateId,
} from "@/lib/certificate-templates";
import { cn } from "@/lib/utils";

export function TemplatesGallery() {
  const [selectedId, setSelectedId] =
    React.useState<CertificateTemplateId>("classic-academic");
  const [previewData, setPreviewData] = React.useState<CertificatePreviewData>(
    SAMPLE_ACADEMIC_PREVIEW,
  );

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = loadSelectedTemplateId();
      setSelectedId(saved);
      if (saved === "event-participation") {
        setPreviewData(SAMPLE_EVENT_PREVIEW);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function handleSelectTemplate(id: CertificateTemplateId) {
    setSelectedId(id);
    saveSelectedTemplateId(id);
    if (
      id === "event-participation" &&
      previewData.certificateTitle === SAMPLE_ACADEMIC_PREVIEW.certificateTitle
    ) {
      setPreviewData(SAMPLE_EVENT_PREVIEW);
    } else if (
      id !== "event-participation" &&
      previewData.certificateTitle === SAMPLE_EVENT_PREVIEW.certificateTitle
    ) {
      setPreviewData(SAMPLE_ACADEMIC_PREVIEW);
    }
  }

  function updateField<K extends keyof CertificatePreviewData>(
    key: K,
    value: CertificatePreviewData[K],
  ) {
    setPreviewData((prev) => ({ ...prev, [key]: value }));
  }

  const activeMeta = getTemplateMeta(selectedId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Design System"
        title="Certificate templates"
        description="Choose an institutional landscape A4 certificate design. Templates control visual presentation only — the backend signs the exact same canonical Ed25519 payload."
        meta={
          <Badge variant="brand">Selected: {activeMeta.name}</Badge>
        }
        actions={
          <Link
            href={`/console/issue?template=${selectedId}`}
            onClick={() => saveSelectedTemplateId(selectedId)}
            className={buttonVariants({ variant: "primary", size: "md" })}
          >
            Continue to Issue Certificate
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        }
      />

      {/* 1. Template selection grid */}
      <section aria-label="Available certificate templates">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {CERTIFICATE_TEMPLATES.map((template) => {
            const isSelected = template.id === selectedId;
            const cardSample =
              template.id === "event-participation"
                ? SAMPLE_EVENT_PREVIEW
                : SAMPLE_ACADEMIC_PREVIEW;

            return (
              <Card
                key={template.id}
                className={cn(
                  "flex flex-col transition-all",
                  isSelected
                    ? "border-primary ring-2 ring-primary/20"
                    : "hover:border-primary/40",
                )}
              >
                <div className="p-3.5 pb-0">
                  <CertificateThumbnail
                    templateId={template.id}
                    data={cardSample}
                  />
                </div>
                <CardContent className="flex flex-1 flex-col gap-3 pt-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-foreground">
                        {template.name}
                      </h2>
                      <p className="text-[11px] text-muted-2">
                        {template.category}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 pt-1">
                      {template.palette.map((hex) => (
                        <span
                          key={hex}
                          className="h-3 w-3 rounded-full border border-border"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-muted">
                    {template.description}
                  </p>

                  <p className="text-[10px] text-muted-2">
                    Best for: {template.recommendedFor}
                  </p>

                  <div className="mt-auto pt-2">
                    <Button
                      type="button"
                      variant={isSelected ? "primary" : "secondary"}
                      size="sm"
                      className="w-full"
                      onClick={() => handleSelectTemplate(template.id)}
                    >
                      {isSelected ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Selected template
                        </>
                      ) : (
                        <>
                          <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />
                          Select template
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* 2. Large preview + Sample data controls */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="overflow-hidden">
          <CardHeader
            title={`Live A4 preview — ${activeMeta.name}`}
            description={activeMeta.tagline}
            action={
              <Badge variant="neutral">
                <Eye className="h-3 w-3" aria-hidden="true" />
                Landscape A4 (297 × 210 mm)
              </Badge>
            }
          />
          <CardContent className="space-y-4">
            <div className="rounded-xl border border-border bg-slate-100/80 p-3 sm:p-5">
              <CertificateCanvas templateId={selectedId} data={previewData} />
            </div>

            <Alert variant="warning" title="Sample preview only — not cryptographically signed">
              <div className="flex items-start gap-2">
                <ShieldAlert
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <p>
                  This preview uses synthetic sample data and a placeholder QR
                  block. Real Ed25519 signatures and verification QR payloads are
                  generated exclusively by the FastAPI backend when you issue a
                  certificate.
                </p>
              </div>
            </Alert>
          </CardContent>
        </Card>

        <Card className="xl:sticky xl:top-24">
          <CardHeader
            title="Sample data preview"
            description="Test how institutional details render on this template."
            action={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setPreviewData(
                    selectedId === "event-participation"
                      ? SAMPLE_EVENT_PREVIEW
                      : SAMPLE_ACADEMIC_PREVIEW,
                  )
                }
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </Button>
            }
          />
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="flex-1"
                onClick={() => setPreviewData(SAMPLE_ACADEMIC_PREVIEW)}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Academic sample
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="flex-1"
                onClick={() => setPreviewData(SAMPLE_EVENT_PREVIEW)}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Event sample
              </Button>
            </div>

            <PreviewInput
              label="Institution name"
              value={previewData.institutionName}
              onChange={(v) => updateField("institutionName", v)}
            />
            <PreviewInput
              label="Certificate title"
              value={previewData.certificateTitle}
              onChange={(v) => updateField("certificateTitle", v)}
            />
            <PreviewInput
              label="Student name"
              value={previewData.studentName}
              onChange={(v) => updateField("studentName", v)}
            />
            <PreviewInput
              label="Course / event name"
              value={previewData.courseOrEventName}
              onChange={(v) => updateField("courseOrEventName", v)}
            />
            <PreviewInput
              label="Grade / achievement"
              value={previewData.gradeOrAchievement}
              onChange={(v) => updateField("gradeOrAchievement", v)}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <PreviewInput
                label="Signatory name"
                value={previewData.signatoryName}
                onChange={(v) => updateField("signatoryName", v)}
              />
              <PreviewInput
                label="Designation"
                value={previewData.signatoryDesignation}
                onChange={(v) => updateField("signatoryDesignation", v)}
              />
            </div>

            <div className="border-t border-border pt-3">
              <Link
                href={`/console/issue?template=${selectedId}`}
                onClick={() => saveSelectedTemplateId(selectedId)}
                className={buttonVariants({
                  variant: "primary",
                  size: "lg",
                  className: "w-full",
                })}
              >
                Continue to Issue Certificate
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function PreviewInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-medium text-muted">{label}</span>
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-8 text-xs"
      />
    </label>
  );
}
