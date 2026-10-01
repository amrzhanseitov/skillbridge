import type { Response } from 'express';
import type { ErrorCode } from './errors.js';

export interface PageMeta {
  readonly total: number;
  readonly page: number;
  readonly limit: number;
}

export interface ApiSuccess<T> {
  readonly success: true;
  readonly data: T;
  readonly error: null;
  readonly meta?: PageMeta;
}

export interface ApiFailure {
  readonly success: false;
  readonly data: null;
  readonly error: { readonly code: ErrorCode; readonly message: string; readonly details?: unknown };
}

export function sendData<T>(res: Response, data: T, status = 200, meta?: PageMeta): void {
  const body: ApiSuccess<T> = meta
    ? { success: true, data, error: null, meta }
    : { success: true, data, error: null };
  res.status(status).json(body);
}

export function sendError(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  details?: unknown,
): void {
  const body: ApiFailure = {
    success: false,
    data: null,
    error: details === undefined ? { code, message } : { code, message, details },
  };
  res.status(status).json(body);
}
