import axios from "axios";

/** Typed API error preserving the backend status and message. */
export class ApiClientError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly fieldErrors: { field: string; message: string }[];

  constructor(
    status: number,
    message: string,
    options?: {
      code?: string;
      fieldErrors?: { field: string; message: string }[];
    },
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = options?.code;
    this.fieldErrors = options?.fieldErrors ?? [];
  }
}

interface BackendErrorBody {
  success?: boolean;
  message?: unknown;
  code?: unknown;
  errors?: unknown;
}

function parseFieldErrors(
  value: unknown,
): { field: string; message: string }[] {
  if (!Array.isArray(value)) return [];
  const result: { field: string; message: string }[] = [];
  for (const entry of value) {
    if (
      entry !== null &&
      typeof entry === "object" &&
      "message" in entry &&
      typeof (entry as { message: unknown }).message === "string"
    ) {
      const field = (entry as { field?: unknown }).field;
      result.push({
        field: typeof field === "string" && field ? field : "body",
        message: (entry as { message: string }).message,
      });
    }
  }
  return result;
}

/**
 * Normalizes axios/fetch failures into ApiClientError. Backend
 * messages are client-safe by design; validation field errors are
 * preserved for forms. Network failures get a clear retry message.
 */
export function toApiClientError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) return error;
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0;
    const body = error.response?.data as BackendErrorBody | undefined;
    const fieldErrors = parseFieldErrors(body?.errors);
    let message: string;
    if (typeof body?.message === "string" && body.message) {
      message = body.message;
    } else if (status === 429) {
      message = "Too many attempts. Please wait a moment and try again.";
    } else if (status === 401) {
      message = "Your session has expired. Please sign in again.";
    } else if (status === 0 || !error.response) {
      message =
        "Could not reach the server. Check that the API is running, then try again.";
    } else {
      message = "Something went wrong. Please try again.";
    }
    return new ApiClientError(status, message, {
      code: typeof body?.code === "string" ? body.code : undefined,
      fieldErrors,
    });
  }
  return new ApiClientError(0, "Something went wrong. Please try again.");
}

/** Extracts a human-readable message from any API error. */
export function getApiErrorMessage(error: unknown): string {
  return toApiClientError(error).message;
}

export function isUnauthorizedError(error: unknown): boolean {
  return toApiClientError(error).status === 401;
}
