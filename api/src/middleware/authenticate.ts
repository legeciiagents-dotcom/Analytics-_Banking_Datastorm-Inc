import type { HttpRequest } from '@azure/functions';
import type { IAuthService } from '../services/interfaces/IAuthService';

/** Verifies the bearer token and returns the authenticated user id (a validated UUID). */
export function authenticateRequest(request: HttpRequest, auth: IAuthService): Promise<string> {
  return auth.authenticate(request.headers.get('authorization'));
}
