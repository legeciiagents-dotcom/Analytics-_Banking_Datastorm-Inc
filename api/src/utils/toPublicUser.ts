import type { User } from '../../../shared/types/entities';
import type { UserRecord } from '../services/repositories/UserRepository';

export function toPublicUser(user: Pick<UserRecord, 'id' | 'email' | 'displayName'>): User {
  return { id: user.id, email: user.email, displayName: user.displayName };
}
