import type { HttpResponseInit } from '@azure/functions';
import { ZodError } from 'zod';
import type { ErrorCode, ErrorDetails, ErrorResponse, FieldIssue } from '../../../shared/types/api';
import { getLogger } from '../utils/logger';
import { AppError } from './AppError';

const logger = getLogger('errors');

export function errorResponse(
  status: number,
  code: ErrorCode,
  message: string,
  details?: ErrorDetails,
): HttpResponseInit {
  const body: ErrorResponse = {
    error: { code, message, ...(details === undefined ? {} : { details }) },
  };
  return { status, jsonBody: body };
}

export function handleError(error: unknown): HttpResponseInit {
  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      logger.error({ err: error, code: error.code }, error.message);
    } else {
      logger.warn({ code: error.code }, error.message);
    }
    return errorResponse(error.statusCode, error.code, error.message, error.details);
  }

  if (error instanceof ZodError) {
    const details: FieldIssue[] = error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    logger.warn({ details }, 'Validation failed');
    return errorResponse(422, 'VALIDATION_ERROR', 'Request validation failed', details);
  }

  logger.error({ err: error }, 'Unhandled error');
  return errorResponse(500, 'INTERNAL_ERROR', 'An internal error occurred');
}
