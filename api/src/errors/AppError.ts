import type { ErrorCode, ErrorDetails } from '../../../shared/types/api';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: ErrorDetails;

  constructor(statusCode: number, code: ErrorCode, message: string, details?: ErrorDetails) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.name = new.target.name;
  }
}
