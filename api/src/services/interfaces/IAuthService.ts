import type { LoginRequest, RegisterRequest } from '../../../../shared/schemas/validation';
import type { Session } from '../../../../shared/types/api';
import type { User } from '../../../../shared/types/entities';

export interface IAuthService {
  createAccount(input: RegisterRequest): Promise<User>;
  login(credentials: LoginRequest): Promise<Session>;
  /** Verifies the bearer token and returns the authenticated user id (UUID). */
  authenticate(authorizationHeader: string | null): Promise<string>;
  getCurrentUser(userId: string): Promise<User>;
}
