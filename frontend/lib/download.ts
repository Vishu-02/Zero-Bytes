/**
 * Browser-only helper for downloading a base64 payload returned by the API.
 * No document processing happens here.
 */
export function downloadBase64File(
  base64: string,
  filename: string,
  mimeType: string,
): void {
  if (typeof window === "undefined") {
    throw new Error("File downloads are only available in the browser.");
  }

  const normalized = base64.includes(",")
    ? base64.slice(base64.indexOf(",") + 1)
    : base64;

  const binary = window.atob(normalized.replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  const blob = new Blob([bytes], { type: mimeType });
  const objectUrl = window.URL.createObjectURL(blob);
  const anchor = window.document.createElement("a");

  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.style.display = "none";

  window.document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1_000);
}
