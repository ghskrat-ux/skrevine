/** Unwraps {ok,data,meta} / {ok:false,error} envelopes and maps codes to Refine HttpError. */
import type {
  SkContractHttpError,
  SkEnvelope,
  SkEnvelopeErrorBody,
  SkEnvelopeErrorDetail,
  SkEnvelopeMeta,
} from "../core/types";

const CODE_TO_STATUS: Record<string, number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  FORBIDDEN_SCOPE: 403,
  FORBIDDEN_FIELD: 403,
  NOT_FOUND: 404,
  ID_TAKEN: 409,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  RATE_LIMITED: 429,
  INVALID_CURSOR: 400,
  OPERATOR_NOT_ALLOWED: 400,
  FIELD_NOT_ALLOWED: 400,
  LIMIT_EXCEEDED: 400,
  BAD_REQUEST: 400,
  VALIDATION_ERROR: 422,
  BATCH_CANCELLED: 409,
};

export function skMapErrorCodeToStatus(code?: string, fallbackStatus = 400): number {
  if (!code) return fallbackStatus;
  return CODE_TO_STATUS[code.toUpperCase()] ?? fallbackStatus;
}

export function skMapDetailsToFieldErrors(
  code: string,
  details?: Record<string, unknown> | SkEnvelopeErrorDetail[]
): Record<string, string | string[]> | undefined {
  if (!details) return undefined;
  const out: Record<string, string | string[]> = {};

  if (Array.isArray(details)) {
    for (const item of details) {
      if (item?.field) {
        out[item.field] = item.message || code;
      }
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }

  if (typeof details.field === "string") {
    out[details.field] =
      typeof details.message === "string"
        ? details.message
        : code.toUpperCase() === "FORBIDDEN_FIELD"
        ? `Forbidden field: ${details.field}`
        : code;
  }

  for (const [key, val] of Object.entries(details)) {
    if (key === "field" || key === "message") continue;
    if (typeof val === "string" || Array.isArray(val)) {
      out[key] = val as string | string[];
    }
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

export function skCreateContractHttpError(
  errorBody: SkEnvelopeErrorBody,
  httpStatus?: number,
  meta?: SkEnvelopeMeta
): SkContractHttpError {
  const code = errorBody.code || "BAD_REQUEST";
  const statusCode = httpStatus ?? skMapErrorCodeToStatus(code, 400);
  const errors = skMapDetailsToFieldErrors(code, errorBody.details);
  let message = errorBody.message || code;

  if (
    code.toUpperCase() === "FORBIDDEN_FIELD" &&
    errorBody.details &&
    !Array.isArray(errorBody.details) &&
    typeof errorBody.details.field === "string" &&
    !message.includes(errorBody.details.field)
  ) {
    message = `${message} (${errorBody.details.field})`;
  }

  const err = new Error(message) as unknown as SkContractHttpError;
  err.name = "SkContractHttpError";
  err.statusCode = statusCode;
  err.code = code;
  err.requestId = meta?.request_id;
  err.details = errorBody.details;
  err.retryAfter = errorBody.retry_after;
  if (errors) {
    err.errors = errors;
  }
  return err;
}

export function skUnwrapEnvelope<T>(
  payload: unknown,
  httpStatus?: number,
  retryAfterHeader?: string | null
): { data: T; meta: SkEnvelopeMeta } {
  if (!payload || typeof payload !== "object" || !("ok" in payload)) {
    if (httpStatus && httpStatus >= 400) {
      throw skCreateContractHttpError(
        {
          code: httpStatus === 413 ? "PAYLOAD_TOO_LARGE" : httpStatus === 429 ? "RATE_LIMITED" : "BAD_REQUEST",
          message: httpStatus === 413 ? "request too large" : "Request failed",
          retry_after: retryAfterHeader ? Number(retryAfterHeader) || undefined : undefined,
        },
        httpStatus
      );
    }
    return { data: payload as T, meta: {} };
  }

  const env = payload as SkEnvelope<T>;
  if (env.ok === true) {
    return { data: env.data, meta: env.meta ?? {} };
  }

  const retryAfter =
    env.error.retry_after ?? (retryAfterHeader ? Number(retryAfterHeader) || undefined : undefined);

  throw skCreateContractHttpError(
    {
      ...env.error,
      retry_after: retryAfter,
    },
    httpStatus,
    env.meta
  );
}

export function skIsForbiddenError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as SkContractHttpError;
  const code = (e.code || "").toUpperCase();
  return (
    e.statusCode === 403 ||
    code === "FORBIDDEN" ||
    code === "FORBIDDEN_SCOPE" ||
    code === "FORBIDDEN_FIELD"
  );
}

export function skIsInvalidCursorError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as SkContractHttpError;
  return (e.code || "").toUpperCase() === "INVALID_CURSOR";
}

export function skIsNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as SkContractHttpError;
  return e.statusCode === 404 || (e.code || "").toUpperCase() === "NOT_FOUND";
}

export function skNormalizeFieldErrors(
  errors: SkContractHttpError["errors"]
): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  if (!errors) return out;
  for (const [k, v] of Object.entries(errors)) {
    if (typeof v === "string" || Array.isArray(v)) {
      out[k] = v;
    } else if (v && typeof v === "object" && "message" in v && typeof v.message === "string") {
      out[k] = v.message;
    } else if (v === true) {
      out[k] = k;
    }
  }
  return out;
}

export function skGetRetryAfterSeconds(error: unknown): number | null {
  if (!error || typeof error !== "object") return null;
  const e = error as SkContractHttpError;
  if (e.statusCode !== 429 && (e.code || "").toUpperCase() !== "RATE_LIMITED") return null;
  const sec = Number(e.retryAfter ?? 0);
  return Number.isFinite(sec) && sec > 0 ? Math.ceil(sec) : 5;
}
