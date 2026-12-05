"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  ShieldCheck,
  UploadCloud,
  X,
} from "lucide-react";

import { VerificationLoader } from "@/components/verify/verification-loader";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import {
  API_VERIFY_PATH,
  DocuProofApiError,
  verifyDocument,
} from "@/lib/api";
import {
  ACCEPTED_FORMATS_LABEL,
  ACCEPT_ATTRIBUTE,
  MAX_UPLOAD_BYTES,
  validateUploadFile,
} from "@/lib/upload";
import { cn, formatFileSize } from "@/lib/utils";
import { saveVerificationResult } from "@/lib/verification-store";

type Phase = "idle" | "uploading" | "verifying";

export function DocumentUploader() {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);

  const [file, setFile] = React.useState<File | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [apiError, setApiError] = React.useState<DocuProofApiError | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [uploadProgress, setUploadProgress] = React.useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);

  const busy = phase !== "idle";

  React.useEffect(() => {
    if (phase === "idle") return;

    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1_000));
    }, 1_000);

    return () => window.clearInterval(interval);
  }, [phase]);

  function selectFile(candidate: File | undefined) {
    if (!candidate || busy) return;

    const validationError = validateUploadFile(candidate);
    setApiError(null);
    setUploadProgress(null);

    if (validationError) {
      setFile(null);
      setFileError(validationError);
      return;
    }

    setFile(candidate);
    setFileError(null);
  }

  function handleInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    selectFile(event.target.files?.[0]);
    event.target.value = "";
  }

  function handleDrop(event: React.DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setIsDragging(false);
    selectFile(event.dataTransfer.files?.[0]);
  }

  function handleDragLeave(event: React.DragEvent<HTMLButtonElement>) {
    const nextTarget = event.relatedTarget as Node | null;
    if (nextTarget && event.currentTarget.contains(nextTarget)) return;
    setIsDragging(false);
  }

  function removeFile() {
    if (busy) return;
    setFile(null);
    setFileError(null);
    setApiError(null);
    setUploadProgress(null);
  }

  async function handleVerify() {
    if (!file || busy) return;

    setApiError(null);
    setUploadProgress(0);
    setElapsedSeconds(0);
    setPhase("uploading");

    try {
      const response = await verifyDocument(file, (progress) => {
        setUploadProgress(progress);
        if (progress === 100) setPhase("verifying");
      });

      saveVerificationResult(response, file.name);
      router.push("/console/verify/results");
    } catch (error) {
      setApiError(
        error instanceof DocuProofApiError
          ? error
          : new DocuProofApiError({
              code: "UNEXPECTED_ERROR",
              message:
                "An unexpected error occurred while verifying the document.",
              kind: "unknown",
            }),
      );
      setPhase("idle");
      setUploadProgress(null);
      setElapsedSeconds(0);
    }
  }

  const isPdf = file?.name.toLowerCase().endsWith(".pdf");

  return (
    <Card>
      <CardHeader
        title="Upload a certificate"
        description={`Drag and drop or select a ${ACCEPTED_FORMATS_LABEL} document. The backend validates file magic bytes and runs all verification checks.`}
        action={<Badge variant="brand">POST {API_VERIFY_PATH}</Badge>}
      />

      <CardContent className="space-y-4">
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept={ACCEPT_ATTRIBUTE}
          onChange={handleInputChange}
          aria-label="Select certificate document"
        />

        {!file ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragEnter={(event) => {
              event.preventDefault();
              if (!busy) setIsDragging(true);
            }}
            onDragOver={(event) => {
              event.preventDefault();
              if (!busy) setIsDragging(true);
            }}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            disabled={busy}
            aria-describedby="upload-requirements"
            className={cn(
              "group flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 disabled:cursor-not-allowed disabled:opacity-60",
              isDragging
                ? "border-primary/70 bg-primary/[0.08]"
                : "border-border-strong/80 bg-surface-2/30 hover:border-primary/50 hover:bg-surface-2/60",
            )}
          >
            <span
              className={cn(
                "mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border transition-colors",
                isDragging
                  ? "border-primary/50 bg-primary/15 text-primary"
                  : "border-border bg-surface-2 text-primary group-hover:border-primary/30 group-hover:bg-primary/10",
              )}
            >
              <UploadCloud className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="text-sm font-medium text-foreground">
              {isDragging ? "Drop the document to attach it" : "Drop your certificate here"}
            </span>
            <span className="mt-1.5 text-xs text-muted">
              or{" "}
              <span className="font-medium text-primary underline-offset-4 group-hover:underline">
                browse files
              </span>{" "}
              from your device
            </span>
            <span
              id="upload-requirements"
              className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-2"
            >
              <span className="rounded-full border border-border bg-background/40 px-2 py-0.5">
                PDF
              </span>
              <span className="rounded-full border border-border bg-background/40 px-2 py-0.5">
                PNG
              </span>
              <span className="rounded-full border border-border bg-background/40 px-2 py-0.5">
                JPG
              </span>
              <span className="rounded-full border border-border bg-background/40 px-2 py-0.5">
                Max 10 MB
              </span>
            </span>
          </button>
        ) : (
          <div className="rounded-xl border border-border bg-surface-2/60 p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                {isPdf ? (
                  <FileText className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <ImageIcon className="h-5 w-5" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {file.name}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-2">
                  {formatFileSize(file.size)} ·{" "}
                  {file.type || "unknown MIME type"} ·{" "}
                  {formatFileSize(MAX_UPLOAD_BYTES)} limit
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge variant={isPdf ? "brand" : "info"}>
                    {isPdf ? "PDF document" : "Image document"}
                  </Badge>
                  <Badge variant="neutral">Ready to upload</Badge>
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => inputRef.current?.click()}
                  disabled={busy}
                >
                  Replace
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={removeFile}
                  disabled={busy}
                  aria-label="Remove selected file"
                  title="Remove selected file"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {fileError ? (
          <Alert variant="error" title="File not accepted">
            {fileError}
          </Alert>
        ) : null}

        {phase === "uploading" ? (
          <div
            className="rounded-xl border border-border bg-surface-2/50 p-4"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium text-foreground">
                Uploading document…
              </p>
              <span className="font-mono text-[11px] tabular-nums text-muted-2">
                {uploadProgress === null ? "—" : `${uploadProgress}%`}
              </span>
            </div>
            <div
              className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-surface-3"
              role="progressbar"
              aria-label="Upload progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={uploadProgress ?? undefined}
            >
              <div
                className={cn(
                  "h-full rounded-full bg-primary transition-[width] duration-300",
                  uploadProgress === null &&
                    "shimmer-surface w-full animate-pulse",
                )}
                style={
                  uploadProgress === null
                    ? undefined
                    : { width: `${uploadProgress}%` }
                }
              />
            </div>
            <p className="mt-2 text-[10px] text-muted-2">
              {formatFileSize(file?.size ?? 0)} · multipart field name{" "}
              <code className="font-mono">file</code>
            </p>
          </div>
        ) : null}

        {phase === "verifying" ? (
          <VerificationLoader elapsedSeconds={elapsedSeconds} />
        ) : null}

        {apiError ? (
          <Alert
            variant="error"
            title="Verification could not be completed"
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void handleVerify()}
                disabled={!file || busy}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </Button>
            }
          >
            <p>{apiError.message}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <Badge variant="danger">{apiError.code}</Badge>
              {apiError.status ? (
                <Badge variant="neutral">HTTP {apiError.status}</Badge>
              ) : null}
              {apiError.requestId ? (
                <Badge variant="neutral">Request {apiError.requestId}</Badge>
              ) : null}
            </div>
            <p className="mt-2 text-[11px] text-muted-2">
              No verification result was created. The results page is only
              populated by a real API response.
            </p>
          </Alert>
        ) : null}
      </CardContent>

      <CardFooter className="flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <p className="inline-flex items-start gap-2 text-[11px] leading-relaxed text-muted-2">
          <ShieldCheck
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary/80"
            aria-hidden="true"
          />
          Uploaded files are processed ephemerally by the backend and deleted
          after analysis.
        </p>
        <Button
          type="button"
          onClick={() => void handleVerify()}
          disabled={!file || busy}
          loading={busy}
          size="lg"
        >
          {phase === "uploading"
            ? "Uploading…"
            : phase === "verifying"
              ? "Verifying…"
              : "Verify document"}
          {!busy ? (
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          ) : null}
        </Button>
      </CardFooter>
    </Card>
  );
}
