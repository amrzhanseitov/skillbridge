import type { ErrorRequestHandler } from 'express';
import { AppError } from '../lib/errors.js';
import { sendError } from '../lib/http.js';
import { logger } from '../lib/logger.js';

interface BodyParserError {
  type?: string;
  status?: number;
}

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  if (err instanceof AppError) {
    sendError(res, err.status, err.code, err.message, err.details);
    return;
  }
  const parserError = err as BodyParserError;
  if (parserError?.type === 'entity.parse.failed') {
    sendError(res, 400, 'VALIDATION_ERROR', 'Request body is not valid JSON');
    return;
  }
  if (parserError?.type === 'entity.too.large') {
    sendError(res, 413, 'VALIDATION_ERROR', 'Request body is too large');
    return;
  }
  logger.error({ err, method: req.method, url: req.originalUrl }, 'request failed');
  sendError(res, 500, 'INTERNAL_ERROR', 'Something went wrong on our side. Please try again.');
};
