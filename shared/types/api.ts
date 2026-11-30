import type { Transaction, User } from './entities';

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'BAD_REQUEST'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'TOO_MANY_REQUESTS'
  | 'PROVIDER_ERROR'
  | 'PROVIDER_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export interface FieldIssue {
  field: string;
  message: string;
}

export type ErrorDetails = FieldIssue[] | Record<string, unknown>;

export interface ErrorResponse {
  error: {
    code: ErrorCode;
    message: string;
    details?: ErrorDetails;
  };
}

export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy';

export interface HealthResponse {
  status: HealthStatus;
  services: Record<string, boolean>;
}

export interface LinkTokenResponse {
  linkToken: string;
  expiresAt: string;
}

export interface SyncResponse {
  status: 'accepted';
}

export interface TransactionPage {
  items: Transaction[];
  nextCursor: string | null;
}

export interface WebhookResponse {
  received: true;
}

export interface Session {
  user: User;
  token: string;
}
