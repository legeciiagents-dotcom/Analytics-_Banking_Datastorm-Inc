import type { HttpRequest, HttpResponseInit } from '@azure/functions';
import { getLogger } from '../utils/logger';

const logger = getLogger('http');

export function logRequest(request: HttpRequest, response: HttpResponseInit, durationMs: number): void {
  // Path only: query strings can carry tokens or filters.
  logger.info(
    { method: request.method, path: new URL(request.url).pathname, status: response.status ?? 200, durationMs },
    'request',
  );
}
