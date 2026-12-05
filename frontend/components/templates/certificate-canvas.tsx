import * as React from "react";
import { Award, GraduationCap, QrCode, ShieldCheck, Sparkles } from "lucide-react";

import type {
  CertificatePreviewData,
  CertificateTemplateId,
} from "@/lib/certificate-templates";
import { cn, formatDate } from "@/lib/utils";

interface CertificateCanvasProps {
  templateId: CertificateTemplateId;
  data: CertificatePreviewData;
  className?: string;
}

export function CertificateCanvas({
  templateId,
  data,
  className,
}: CertificateCanvasProps) {
  switch (templateId) {
    case "classic-academic":
      return <ClassicAcademicTemplate data={data} className={className} />;
    case "modern-minimal":
      return <ModernMinimalTemplate data={data} className={className} />;
    case "event-participation":
      return <EventParticipationTemplate data={data} className={className} />;
    case "premium-achievement":
      return <PremiumAchievementTemplate data={data} className={className} />;
  }
}

/**
 * Renders a crisp scaled-down A4 landscape preview inside template cards
 * without breaking the full A4 proportions.
 */
export function CertificateThumbnail({
  templateId,
  data,
}: {
  templateId: CertificateTemplateId;
  data: CertificatePreviewData;
}) {
  return (
    <div className="relative aspect-[297/210] w-full overflow-hidden rounded-xl border border-border bg-slate-100 shadow-sm">
      <div
        className="pointer-events-none origin-top-left select-none"
        style={{
          width: "900px",
          height: "636px",
          transform: "scale(0.36)",
        }}
      >
        <CertificateCanvas
          templateId={templateId}
          data={data}
          className="h-full w-full"
        />
      </div>
    </div>
  );
}

function InstitutionCrest({
  data,
  tone = "gold",
}: {
  data: CertificatePreviewData;
  tone?: "gold" | "navy" | "blue" | "dark-gold";
}) {
  if (data.institutionLogoUrl) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element -- institution logo may be a user-supplied URL or data URI */
      <img
        src={data.institutionLogoUrl}
        alt={`${data.institutionName} logo`}
        className="h-12 w-12 rounded-full object-contain"
      />
    );
  }

  const styles = {
    gold: "border-[#c49a3a]/60 bg-[#f9f2df] text-[#9b721e]",
    navy: "border-[#0f2744]/20 bg-[#eef3f9] text-[#0f2744]",
    blue: "border-[#2563eb]/25 bg-[#eff6ff] text-[#1d4ed8]",
    "dark-gold": "border-[#d4af37]/50 bg-[#132544] text-[#e8c766]",
  }[tone];

  return (
    <div
      className={cn(
        "flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2",
        styles,
      )}
    >
      <GraduationCap className="h-6 w-6" aria-hidden="true" />
    </div>
  );
}

function QrVerificationBlock({
  data,
  dark = false,
}: {
  data: CertificatePreviewData;
  dark?: boolean;
}) {
  return (
    <div className="flex shrink-0 flex-col items-center text-center">
      <div
        className={cn(
          "flex h-16 w-16 items-center justify-center overflow-hidden rounded-md border p-1 sm:h-[72px] sm:w-[72px]",
          dark
            ? "border-[#d4af37]/60 bg-white text-slate-900"
            : "border-slate-300 bg-white text-slate-800",
        )}
      >
        {data.qrImageBase64 ? (
          /* eslint-disable-next-line @next/next/no-img-element -- backend returns base64 PNG QR */
          <img
            src={`data:image/png;base64,${data.qrImageBase64}`}
            alt={`Verification QR code for ${data.documentId}`}
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-0.5 text-slate-400">
            <QrCode className="h-8 w-8 sm:h-10 sm:w-10" aria-hidden="true" />
            <span className="text-[7px] font-semibold uppercase tracking-wider text-slate-500">
              Sample QR
            </span>
          </div>
        )}
      </div>
      <p
        className={cn(
          "mt-1 text-[8px] font-semibold uppercase tracking-[0.1em] sm:text-[9px]",
          dark ? "text-[#e8c766]" : "text-slate-600",
        )}
      >
        {data.isBackendIssued ? "Ed25519 Signed QR" : "Preview · Unsigned"}
      </p>
    </div>
  );
}

function SignatoryBlock({
  data,
  dark = false,
  align = "left",
}: {
  data: CertificatePreviewData;
  dark?: boolean;
  align?: "left" | "right";
}) {
  return (
    <div
      className={cn(
        "min-w-[140px] max-w-[210px] shrink-0",
        align === "right" ? "text-right" : "text-center sm:text-left",
      )}
    >
      <p
        className={cn(
          "font-serif text-sm italic sm:text-base",
          dark ? "text-[#f8e7b0]" : "text-slate-800",
        )}
      >
        {data.signatoryName || "Authorized Signatory"}
      </p>
      <div
        className={cn(
          "my-1 h-px w-full",
          dark ? "bg-[#d4af37]/50" : "bg-slate-400/70",
        )}
      />
      <p
        className={cn(
          "text-[9px] font-semibold uppercase tracking-[0.11em] sm:text-[10px]",
          dark ? "text-slate-200" : "text-slate-700",
        )}
      >
        {data.signatoryDesignation || "Registrar / Dean"}
      </p>
      <p
        className={cn(
          "mt-0.5 truncate text-[8px] sm:text-[9px]",
          dark ? "text-slate-400" : "text-slate-500",
        )}
      >
        {data.institutionName}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. Classic Academic                                                        */
/* -------------------------------------------------------------------------- */
function ClassicAcademicTemplate({
  data,
  className,
}: {
  data: CertificatePreviewData;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative box-border aspect-[297/210] w-full overflow-hidden rounded-lg bg-[#fffdf8] p-4 text-slate-900 shadow-lg sm:p-6",
        className,
      )}
    >
      {/* Outer & inner gold borders */}
      <div className="relative box-border flex h-full w-full flex-col border-[3px] border-[#b6892f] p-1.5 sm:p-2.5">
        <div className="box-border flex h-full w-full flex-col justify-between border border-[#d4af37]/70 px-5 py-4 sm:px-8 sm:py-5">
          {/* Corner ornaments */}
          <span className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 border-l-2 border-t-2 border-[#b6892f]" />
          <span className="pointer-events-none absolute right-2.5 top-2.5 h-3.5 w-3.5 border-r-2 border-t-2 border-[#b6892f]" />
          <span className="pointer-events-none absolute bottom-2.5 left-2.5 h-3.5 w-3.5 border-b-2 border-l-2 border-[#b6892f]" />
          <span className="pointer-events-none absolute bottom-2.5 right-2.5 h-3.5 w-3.5 border-b-2 border-r-2 border-[#b6892f]" />

          {/* Header */}
          <div className="flex shrink-0 flex-col items-center text-center">
            <div className="flex items-center gap-3">
              <InstitutionCrest data={data} tone="gold" />
              <div className="text-left">
                <p className="font-serif text-xs font-bold uppercase tracking-[0.18em] text-[#8d671b] sm:text-sm">
                  {data.institutionName || "Institution Name"}
                </p>
                <p className="text-[9px] uppercase tracking-[0.16em] text-slate-500">
                  Official Academic Credential
                </p>
              </div>
            </div>
            <h2 className="mt-2 font-serif text-lg font-bold tracking-wide text-slate-900 sm:mt-3 sm:text-2xl">
              {data.certificateTitle || "Certificate of Academic Achievement"}
            </h2>
            <div className="mt-1.5 h-0.5 w-28 bg-gradient-to-r from-transparent via-[#c49a3a] to-transparent" />
          </div>

          {/* Body */}
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center py-1 text-center">
            <p className="font-serif text-xs italic text-slate-600 sm:text-sm">
              This is to certify that
            </p>
            <p className="mt-0.5 font-serif text-xl font-bold text-[#1e3a5f] sm:mt-1 sm:text-3xl">
              {data.studentName || "Student Name"}
            </p>
            <p className="mt-1.5 text-[11px] text-slate-600 sm:text-xs">
              has successfully completed the academic requirements for
            </p>
            <p className="mt-0.5 font-serif text-sm font-semibold text-slate-900 sm:text-base">
              {data.courseOrEventName || "Course / Program Name"}
            </p>
            <p className="mt-1.5 inline-block rounded-full border border-[#d4af37]/50 bg-[#fdf8e8] px-3 py-0.5 text-[10px] font-semibold text-[#7d5a12] sm:text-xs">
              Standing: {data.gradeOrAchievement || "Grade / Achievement"}
            </p>
          </div>

          {/* Footer: Bottom-left QR | Bottom-center ID & Date | Bottom-right Signatory */}
          <div className="grid shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-end gap-3 border-t border-[#d4af37]/30 pt-2.5 sm:gap-5">
            <QrVerificationBlock data={data} />
            <div className="space-y-0.5 pb-1 text-center text-[9px] text-slate-600 sm:text-[10px]">
              <p>
                <span className="font-semibold text-slate-800">Document ID:</span>{" "}
                <span className="font-mono">{data.documentId}</span>
              </p>
              <p>
                <span className="font-semibold text-slate-800">Issue Date:</span>{" "}
                {formatDate(data.issueDate)}
              </p>
            </div>
            <SignatoryBlock data={data} align="right" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Modern Minimal                                                          */
/* -------------------------------------------------------------------------- */
function ModernMinimalTemplate({
  data,
  className,
}: {
  data: CertificatePreviewData;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex aspect-[297/210] w-full overflow-hidden rounded-lg bg-white text-slate-900 shadow-lg",
        className,
      )}
    >
      {/* Left architectural navy bar */}
      <div className="w-4 shrink-0 bg-[#0f2744] sm:w-6" />

      <div className="flex flex-1 flex-col justify-between p-5 sm:p-9">
        {/* Top bar */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <InstitutionCrest data={data} tone="navy" />
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0f2744] sm:text-sm">
                {data.institutionName || "Institution Name"}
              </p>
              <p className="text-[10px] text-slate-500">
                Verified Digital Credential
              </p>
            </div>
          </div>
          <div className="text-right font-mono text-[10px] text-slate-500">
            <p>ID: {data.documentId}</p>
            <p>ISSUED: {data.issueDate}</p>
          </div>
        </div>

        {/* Center content */}
        <div className="my-auto py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#0f2744]/70 sm:text-xs">
            {data.certificateTitle || "Certificate of Completion"}
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0f2744] sm:text-4xl">
            {data.studentName || "Student Name"}
          </h2>
          <p className="mt-3 max-w-xl text-xs leading-relaxed text-slate-600 sm:text-sm">
            Has fulfilled all curriculum and assessment standards for{" "}
            <span className="font-semibold text-slate-900">
              {data.courseOrEventName || "Course / Program Name"}
            </span>
            .
          </p>

          <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2">
            <ShieldCheck className="h-4 w-4 text-[#0f2744]" aria-hidden="true" />
            <span className="text-xs font-semibold text-[#0f2744]">
              Result: {data.gradeOrAchievement || "Grade / Achievement"}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 pt-4">
          <SignatoryBlock data={data} />
          <QrVerificationBlock data={data} />
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Event Participation                                                     */
/* -------------------------------------------------------------------------- */
function EventParticipationTemplate({
  data,
  className,
}: {
  data: CertificatePreviewData;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex aspect-[297/210] w-full flex-col justify-between overflow-hidden rounded-lg bg-[#f8fbff] p-5 text-slate-900 shadow-lg sm:p-9",
        className,
      )}
    >
      {/* Blue geometric decorations */}
      <div
        className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rotate-45 bg-gradient-to-br from-[#1d4ed8] to-[#0ea5e9] opacity-90 sm:h-56 sm:w-56"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-14 -left-14 h-40 w-40 rotate-45 bg-gradient-to-tr from-[#1d4ed8]/85 to-[#38bdf8]/75 sm:h-52 sm:w-52"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-3 rounded-lg border border-[#2563eb]/20"
        aria-hidden="true"
      />

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <InstitutionCrest data={data} tone="blue" />
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#1e40af] sm:text-sm">
              {data.institutionName || "Institution Name"}
            </p>
            <p className="text-[10px] font-medium text-slate-500">
              Workshops · Hackathons · Student Events
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#1d4ed8] shadow-sm">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          Event Credential
        </span>
      </div>

      {/* Main */}
      <div className="relative z-10 my-auto py-2 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#2563eb]">
          {data.certificateTitle || "Certificate of Participation"}
        </p>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          {data.studentName || "Participant Name"}
        </h2>
        <p className="mt-2 text-xs text-slate-600 sm:text-sm">
          actively participated in and contributed to
        </p>
        <p className="mx-auto mt-1.5 max-w-2xl text-base font-bold text-[#1e3a8a] sm:text-xl">
          {data.courseOrEventName || "Event / Workshop Name"}
        </p>
        <p className="mt-2 inline-block rounded-md bg-[#dbeafe] px-3 py-1 text-xs font-semibold text-[#1e40af]">
          Recognition: {data.gradeOrAchievement || "Participation"}
        </p>
      </div>

      {/* Footer */}
      <div className="relative z-10 flex flex-wrap items-end justify-between gap-4 pl-6 sm:pl-10">
        <div className="space-y-0.5 text-[10px] text-slate-600">
          <p className="font-mono">ID: {data.documentId}</p>
          <p>Date: {formatDate(data.issueDate)}</p>
        </div>
        <SignatoryBlock data={data} />
        <QrVerificationBlock data={data} />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Premium Achievement                                                     */
/* -------------------------------------------------------------------------- */
function PremiumAchievementTemplate({
  data,
  className,
}: {
  data: CertificatePreviewData;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative box-border aspect-[297/210] w-full overflow-hidden rounded-lg bg-[#0b162a] p-4 text-slate-100 shadow-xl sm:p-6",
        className,
      )}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(212,175,55,0.18),transparent_60%)]"
        aria-hidden="true"
      />
      <div className="relative box-border flex h-full w-full flex-col border-2 border-[#d4af37]/80 p-1.5 sm:p-2.5">
        <div className="box-border flex h-full w-full flex-col justify-between border border-[#d4af37]/35 px-5 py-4 sm:px-8 sm:py-5">
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <InstitutionCrest data={data} tone="dark-gold" />
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#e8c766] sm:text-sm">
                  {data.institutionName || "Institution Name"}
                </p>
                <p className="text-[10px] uppercase tracking-[0.16em] text-slate-400">
                  Distinguished Honor Roll
                </p>
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/60 bg-[#d4af37]/10 text-[#e8c766]">
              <Award className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>

          {/* Body */}
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center py-1 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#d4af37] sm:text-[11px]">
              {data.certificateTitle || "Certificate of Excellence"}
            </p>
            <h2 className="mt-1.5 font-serif text-xl font-bold tracking-wide text-white sm:text-3xl">
              {data.studentName || "Recipient Name"}
            </h2>
            <p className="mt-1.5 text-[11px] text-slate-300 sm:text-xs">
              is hereby honored with distinction for
            </p>
            <p className="mt-0.5 font-serif text-sm font-semibold text-[#f8e7b0] sm:text-lg">
              {data.courseOrEventName || "Course / Achievement"}
            </p>
            <p className="mt-1.5 inline-block rounded-full border border-[#d4af37]/50 bg-[#d4af37]/15 px-3.5 py-0.5 text-[11px] font-semibold text-[#f8e7b0] sm:text-xs">
              {data.gradeOrAchievement || "With Highest Distinction"}
            </p>
          </div>

          {/* Footer: Bottom-left QR | Bottom-center ID & Date | Bottom-right Signatory */}
          <div className="grid shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-end gap-3 border-t border-[#d4af37]/25 pt-2.5 sm:gap-5">
            <QrVerificationBlock data={data} dark />
            <div className="space-y-0.5 pb-1 text-center text-[9px] text-slate-300 sm:text-[10px]">
              <p>
                <span className="text-[#d4af37]">Document ID:</span>{" "}
                <span className="font-mono">{data.documentId}</span>
              </p>
              <p>
                <span className="text-[#d4af37]">Issue Date:</span>{" "}
                {formatDate(data.issueDate)}
              </p>
            </div>
            <SignatoryBlock data={data} dark align="right" />
          </div>
        </div>
      </div>
    </div>
  );
}
