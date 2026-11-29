import type { IDatabaseService } from '../interfaces/IDatabaseService';
import { COLLECTIONS } from '../database/collections';

export interface UserRecord {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export type NewUser = Pick<UserRecord, 'id' | 'email' | 'displayName' | 'passwordHash'>;

export class UserRepository {
  constructor(private readonly db: IDatabaseService) {}

  findByEmail(email: string): Promise<UserRecord | null> {
    return this.db.findOne<UserRecord>(COLLECTIONS.users, { email });
  }

  findById(id: string): Promise<UserRecord | null> {
    return this.db.findById<UserRecord>(COLLECTIONS.users, id);
  }

  create(user: NewUser): Promise<UserRecord> {
    return this.db.create<NewUser>(COLLECTIONS.users, user) as Promise<UserRecord>;
  }
}
