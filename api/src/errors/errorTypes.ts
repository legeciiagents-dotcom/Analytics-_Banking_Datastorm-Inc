import type { FieldIssue } from '../../../shared/types/api';
import { AppError } from './AppError';

export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    super(404, 'NOT_FOUND', id ? `${resource} with ID '${id}' was not found` : `${resource} was not found`);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: FieldIssue[]) {
    super(422, 'VALIDATION_ERROR', message, details);
  }
}

export class BadRequestError extends AppError {
  constructor(message: string) {
    super(400, 'BAD_REQUEST', message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, 'CONFLICT', message);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(401, 'UNAUTHORIZED', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Insufficient permissions') {
    super(403, 'FORBIDDEN', message);
  }
}

/** Fail-closed denial from the consent gate; `reasonCodes` tells the client what to fix. */
export class ConsentRequiredError extends AppError {
  constructor(reasonCodes: readonly string[]) {
    super(403, 'FORBIDDEN', 'Consent is required before this action', {
      reason: 'CONSENT_REQUIRED',
      reasonCodes: [...reasonCodes],
    });
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message: string, retryAfterSeconds: number) {
    super(429, 'TOO_MANY_REQUESTS', message, { retryAfterSeconds });
  }
}

/** Upstream aggregation provider failure. Never carries upstream payloads or credentials. */
export class ProviderError extends AppError {
  public readonly provider: string;
  /** True when the provider rejected the stored credential and the user must reconnect. */
  public readonly reauthRequired: boolean;

  constructor(provider: string, message: string, options: { reauthRequired?: boolean } = {}) {
    super(502, 'PROVIDER_ERROR', message, { provider });
    this.provider = provider;
    this.reauthRequired = options.reauthRequired ?? false;
  }
}

/** Provider has no credentials configured; raised from methods, never from constructors. */
export class ProviderUnavailableError extends AppError {
  constructor(provider: string) {
    super(503, 'PROVIDER_UNAVAILABLE', `Provider '${provider}' is not configured`, { provider });
  }
}
