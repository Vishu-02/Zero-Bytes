/** Frontend-side upload constraints mirrored from the API contract. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_UPLOAD_LABEL = "10 MB";

export const ACCEPTED_EXTENSIONS = [".pdf", ".png", ".jpg", ".jpeg"] as const;
export const ACCEPTED_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
] as const;

export const ACCEPT_ATTRIBUTE = [
  ...ACCEPTED_EXTENSIONS,
  ...ACCEPTED_MIME_TYPES,
].join(",");

export const ACCEPTED_FORMATS_LABEL = "PDF, PNG, JPG or JPEG";

/**
 * Lightweight client-side pre-flight validation. The backend remains
 * authoritative for extension, MIME type, magic bytes, and size.
 */
export function validateUploadFile(file: File): string | null {
  const name = file.name.toLowerCase();
  const hasAcceptedExtension = ACCEPTED_EXTENSIONS.some((extension) =>
    name.endsWith(extension),
  );

  if (!hasAcceptedExtension) {
    return `Unsupported file type. Upload a ${ACCEPTED_FORMATS_LABEL} document.`;
  }

  if (
    file.type &&
    !ACCEPTED_MIME_TYPES.includes(
      file.type as (typeof ACCEPTED_MIME_TYPES)[number],
    )
  ) {
    return `The file MIME type "${file.type}" is not supported. Upload a ${ACCEPTED_FORMATS_LABEL} document.`;
  }

  if (file.size === 0) {
    return "The selected file is empty. Choose a valid certificate document.";
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return `The file exceeds the ${MAX_UPLOAD_LABEL} upload limit.`;
  }

  return null;
}
