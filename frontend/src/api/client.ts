import type { ApiEnvelope, ErrorCode, FieldIssue, PageMeta } from './types';

export type ClientErrorCode = ErrorCode | 'NETWORK_ERROR';

export class ApiError extends Error {
  readonly status: number;
  readonly code: ClientErrorCode;
  readonly details: readonly FieldIssue[];

  constructor(status: number, code: ClientErrorCode, message: string, details: readonly FieldIssue[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** Message for a specific input field, if the server reported one. */
  fieldError(field: string): string | undefined {
    return this.details.find((issue) => issue.field === field)?.message;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** User-facing message for any thrown value. */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof ApiError) return error.message;
  return fallback;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type QueryValue = string | number | boolean | undefined | null;

export interface RequestOptions {
  readonly method?: Method;
  readonly body?: unknown;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly signal?: AbortSignal;
}

export interface ApiResult<T> {
  readonly data: T;
  readonly meta?: PageMeta;
}

function buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  const hasBody = options.body !== undefined;
  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? 'GET',
      credentials: 'same-origin',
      headers: hasBody ? { 'Content-Type': 'application/json' } : undefined,
      body: hasBody ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check that the API is running and try again.');
  }

  const envelope = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!envelope || typeof envelope !== 'object' || !('success' in envelope)) {
    throw new ApiError(response.status, 'INTERNAL_ERROR', 'Unexpected response from the server.');
  }
  if (!envelope.success) {
    const { code, message, details } = envelope.error;
    throw new ApiError(response.status, code, message, details ?? []);
  }
  return envelope.meta ? { data: envelope.data, meta: envelope.meta } : { data: envelope.data };
}

/** Uploads a raw file body (e.g. an image) and unwraps the envelope. */
export async function apiUpload<T>(path: string, file: Blob): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check that the API is running and try again.');
  }
  if (response.status === 413) throw new ApiError(413, 'VALIDATION_ERROR', 'The file is too large (max 2 MB).');
  const envelope = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!envelope || typeof envelope !== 'object' || !('success' in envelope)) {
    throw new ApiError(response.status, 'INTERNAL_ERROR', 'Unexpected response from the server.');
  }
  if (!envelope.success) {
    throw new ApiError(response.status, envelope.error.code, envelope.error.message, envelope.error.details ?? []);
  }
  return envelope.data;
}

export const http = {
  get: <T>(path: string, query?: RequestOptions['query'], signal?: AbortSignal) =>
    apiRequest<T>(path, { query, signal }).then((result) => result.data),
  getPage: <T>(path: string, query?: RequestOptions['query'], signal?: AbortSignal) => apiRequest<T>(path, { query, signal }),
  post: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'POST', body: body ?? {} }).then((r) => r.data),
  /** Idempotent upserts and toggles (shortlist, blocks). */
  put: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PUT', body: body ?? {} }).then((r) => r.data),
  patch: <T>(path: string, body: unknown) => apiRequest<T>(path, { method: 'PATCH', body }).then((r) => r.data),
  delete: <T>(path: string) => apiRequest<T>(path, { method: 'DELETE' }).then((r) => r.data),
};
