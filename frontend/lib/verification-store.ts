import type { VerifyDocumentResponse } from "@/lib/contracts";
import { normalizeVerifyResponse } from "@/lib/normalize-verify-response";

/**
 * The proposed API contract has no `GET /verifications/{id}` endpoint and no
 * persistent history endpoint. Until one is agreed, the latest verification
 * result is kept in module memory and sessionStorage so the results page can be
 * navigated to without inventing a backend API.
 *
 * This is explicitly session-only state, not a verification audit log.
 */
const STORAGE_KEY = "docuproof:last-verification";

export interface StoredVerification {
  result: VerifyDocumentResponse;
  savedAt: string;
  fileName: string | null;
}

let memoryStore: StoredVerification | null = null;

function canUseSessionStorage(): boolean {
  return typeof window !== "undefined" && "sessionStorage" in window;
}

export function saveVerificationResult(
  result: VerifyDocumentResponse,
  fileName: string | null,
): StoredVerification {
  const stored: StoredVerification = {
    result: normalizeVerifyResponse(result),
    savedAt: new Date().toISOString(),
    fileName,
  };

  memoryStore = stored;

  if (canUseSessionStorage()) {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // Annotated previews can be large. Retry without the preview image so the
      // textual report still survives a page refresh, then keep the full result
      // in memory for the current navigation.
      try {
        const withoutPreview: StoredVerification = {
          ...stored,
          result: { ...stored.result, annotated_preview: null },
        };
        window.sessionStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(withoutPreview),
        );
      } catch {
        // Session storage may be unavailable; in-memory state still works.
      }
    }
  }

  return stored;
}

export function loadVerificationResult(): StoredVerification | null {
  if (memoryStore) return memoryStore;
  if (!canUseSessionStorage()) return null;

  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredVerification;
    if (!parsed?.result?.verification_id) return null;
    const normalized: StoredVerification = {
      ...parsed,
      result: normalizeVerifyResponse(parsed.result),
    };
    memoryStore = normalized;
    return normalized;
  } catch {
    return null;
  }
}

export function clearVerificationResult(): void {
  memoryStore = null;
  if (!canUseSessionStorage()) return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage cleanup failures.
  }
}
