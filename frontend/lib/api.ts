import axios, { type AxiosProgressEvent } from "axios";

import { getStoredAccessToken } from "@/lib/auth-storage";
import type {
  ApiErrorResponse,
  AuthUserProfile,
  ForgotPasswordRequest,
  HealthResponse,
  IssueCertificateRequest,
  IssueCertificateResponse,
  LoginRequest,
  LoginResponse,
  RegisterVerifierRequest,
  UserRole,
  VerifyDocumentResponse,
} from "@/lib/contracts";
import {
  normalizeSignedPayload,
  normalizeVerifyResponse,
} from "@/lib/normalize-verify-response";

/**
 * Backend base URL is configurable through `NEXT_PUBLIC_API_BASE_URL`.
 * The documented value already includes the versioned `/api/v1` prefix.
 */
export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1"
).replace(/\/+$/, "");

export const API_ISSUE_PATH = "/documents/issue";
export const API_VERIFY_PATH = "/documents/verify";
export const API_HEALTH_PATH = "/health";

/** Verification can take longer because the backend runs OCR/forensics. */
export const VERIFY_TIMEOUT_MS = 60_000;
export const DEFAULT_TIMEOUT_MS = 30_000;
export const HEALTH_TIMEOUT_MS = 8_000;

export type ApiErrorKind = "network" | "timeout" | "http" | "unknown";

export class DocuProofApiError extends Error {
  readonly code: string;
  readonly kind: ApiErrorKind;
  readonly status?: number;
  readonly details?: Record<string, unknown>;
  readonly requestId?: string;

  constructor(options: {
    message: string;
    code: string;
    kind: ApiErrorKind;
    status?: number;
    details?: Record<string, unknown>;
    requestId?: string;
  }) {
    super(options.message);
    this.name = "DocuProofApiError";
    this.code = options.code;
    this.kind = options.kind;
    this.status = options.status;
    this.details = options.details;
    this.requestId = options.requestId;
  }
}

const http = axios.create({
  baseURL: API_BASE_URL,
  headers: { Accept: "application/json" },
  timeout: DEFAULT_TIMEOUT_MS,
});

http.interceptors.request.use((config) => {
  const token = getStoredAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function toDocuProofApiError(error: unknown): DocuProofApiError {
  if (error instanceof DocuProofApiError) return error;

  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const payload = error.response?.data as ApiErrorResponse | undefined;

    if (payload?.error?.code && payload.error.message) {
      return new DocuProofApiError({
        code: payload.error.code,
        message: payload.error.message,
        kind: "http",
        status,
        details: payload.error.details,
        requestId: payload.request_id,
      });
    }

    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return new DocuProofApiError({
        code: "REQUEST_TIMEOUT",
        message:
          "The DocuProof API took too long to respond. Verification can take up to a minute — try again, or check the backend logs.",
        kind: "timeout",
      });
    }

    if (!error.response) {
      return new DocuProofApiError({
        code: "NETWORK_ERROR",
        message: `Could not reach the DocuProof API at ${API_BASE_URL}. Make sure the backend is running and NEXT_PUBLIC_API_BASE_URL is correct.`,
        kind: "network",
      });
    }

    return new DocuProofApiError({
      code: "HTTP_ERROR",
      message: `The DocuProof API returned HTTP ${status ?? "unknown"}. Check the backend logs for details.`,
      kind: "http",
      status,
    });
  }

  if (error instanceof Error) {
    return new DocuProofApiError({
      code: "UNEXPECTED_ERROR",
      message: error.message,
      kind: "unknown",
    });
  }

  return new DocuProofApiError({
    code: "UNEXPECTED_ERROR",
    message: "An unexpected error occurred while contacting the DocuProof API.",
    kind: "unknown",
  });
}

/** `GET /api/v1/health` */
export async function getHealth(): Promise<HealthResponse> {
  try {
    const { data } = await http.get<HealthResponse>(API_HEALTH_PATH, {
      timeout: HEALTH_TIMEOUT_MS,
    });
    return data;
  } catch (error) {
    throw toDocuProofApiError(error);
  }
}

/** `POST /api/v1/documents/issue` */
export async function issueCertificate(
  request: IssueCertificateRequest,
): Promise<IssueCertificateResponse> {
  const body: IssueCertificateRequest = {
    ...request,
    certificate_id: request.certificate_id?.trim() || undefined,
  };

  try {
    const { data } = await http.post<IssueCertificateResponse>(
      API_ISSUE_PATH,
      body,
    );
    const normalizedPayload = normalizeSignedPayload(data.canonical_payload);
    return normalizedPayload
      ? { ...data, canonical_payload: normalizedPayload }
      : data;
  } catch (error) {
    throw toDocuProofApiError(error);
  }
}

/** `POST /api/v1/documents/verify` (multipart/form-data, field name `file`). */
export async function verifyDocument(
  file: File,
  onUploadProgress?: (progress: number | null) => void,
): Promise<VerifyDocumentResponse> {
  const formData = new FormData();
  formData.append("file", file);

  try {
    const { data } = await http.post<unknown>(
      API_VERIFY_PATH,
      formData,
      {
        timeout: VERIFY_TIMEOUT_MS,
        onUploadProgress: (event: AxiosProgressEvent) => {
          if (!onUploadProgress) return;
          if (!event.total) {
            onUploadProgress(null);
            return;
          }
          onUploadProgress(
            Math.min(100, Math.round((event.loaded / event.total) * 100)),
          );
        },
      },
    );
    return normalizeVerifyResponse(data);
  } catch (error) {
    throw toDocuProofApiError(error);
  }
}

/** `POST /api/v1/auth/login` */
export async function loginWithPassword(
  payload: LoginRequest,
): Promise<LoginResponse> {
  try {
    const { data } = await http.post<LoginResponse>("/auth/login", payload);
    return data;
  } catch (error) {
    throw toDocuProofApiError(error);
  }
}

/** `POST /api/v1/auth/direct-login` */
export async function directLoginWithRole(
  role: UserRole,
): Promise<LoginResponse> {
  try {
    const { data } = await http.post<LoginResponse>("/auth/direct-login", {
      role,
    });
    return data;
  } catch (error) {
    throw toDocuProofApiError(error);
  }
}

/** `POST /api/v1/auth/register` (Verifier self-signup only) */
export async function registerVerifier(
  payload: RegisterVerifierRequest,
): Promise<AuthUserProfile> {
  try {
    const { data } = await http.post<AuthUserProfile>("/auth/register", payload);
    return data;
  } catch (error) {
    throw toDocuProofApiError(error);
  }
}

/** `POST /api/v1/auth/logout` */
export async function logoutSession(): Promise<void> {
  try {
    await http.post("/auth/logout");
  } catch {
    // Session is still cleared client-side even if token already expired.
  }
}

/** `POST /api/v1/auth/forgot-password` */
export async function requestPasswordReset(
  payload: ForgotPasswordRequest,
): Promise<{ message: string }> {
  try {
    const { data } = await http.post<{ message: string }>(
      "/auth/forgot-password",
      payload,
    );
    return data;
  } catch (error) {
    throw toDocuProofApiError(error);
  }
}

/** `GET /api/v1/auth/me` */
export async function getCurrentUserProfile(): Promise<AuthUserProfile> {
  try {
    const { data } = await http.get<AuthUserProfile>("/auth/me");
    return data;
  } catch (error) {
    throw toDocuProofApiError(error);
  }
}
