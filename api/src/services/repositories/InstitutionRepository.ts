import type { Institution, InstitutionStatus, ProviderId } from '../../../../shared/types/entities';
import { COLLECTIONS } from '../database/collections';
import type { IDatabaseService } from '../interfaces/IDatabaseService';

export interface InstitutionRecord {
  id: string;
  userId: string;
  provider: ProviderId;
  providerItemId: string;
  name: string;
  status: InstitutionStatus;
  /** Blob name in the `provider-credentials` container; the credential itself is never in the database. */
  credentialRef: string;
  lastSyncedAt: string;
  createdAt: string;
  updatedAt: string;
}

export type NewInstitution = Omit<InstitutionRecord, 'createdAt' | 'updatedAt'>;

export class InstitutionRepository {
  constructor(private readonly db: IDatabaseService) {}

  listForUser(userId: string): Promise<Institution[]> {
    return this.db.query<Institution>(
      `SELECT i.id, i.name, i.provider, i.status, i.last_synced_at,
              (SELECT COUNT(*)::int FROM accounts a WHERE a.institution_id = i.id) AS account_count
         FROM institutions i
        WHERE i.user_id = $1
        ORDER BY i.name`,
      [userId],
    );
  }

  findForUser(userId: string, id: string): Promise<InstitutionRecord | null> {
    return this.db.findOne<InstitutionRecord>(COLLECTIONS.institutions, { id, userId });
  }

  findByProviderItem(provider: ProviderId, providerItemId: string): Promise<InstitutionRecord | null> {
    return this.db.findOne<InstitutionRecord>(COLLECTIONS.institutions, { provider, providerItemId });
  }

  create(institution: NewInstitution): Promise<InstitutionRecord> {
    return this.db.create<NewInstitution>(COLLECTIONS.institutions, institution) as Promise<InstitutionRecord>;
  }

  update(
    id: string,
    patch: Partial<Pick<InstitutionRecord, 'status' | 'lastSyncedAt' | 'name'>>,
  ): Promise<InstitutionRecord | null> {
    return this.db.update<InstitutionRecord>(COLLECTIONS.institutions, id, patch);
  }

  async countAccounts(id: string): Promise<number> {
    return this.db.count(COLLECTIONS.accounts, { institutionId: id });
  }

  async deleteForUser(userId: string, id: string): Promise<boolean> {
    return (await this.db.execute('DELETE FROM institutions WHERE id = $1 AND user_id = $2', [id, userId])) > 0;
  }

  async deleteAllForUser(userId: string): Promise<number> {
    return this.db.execute('DELETE FROM institutions WHERE user_id = $1', [userId]);
  }

  async listCredentialRefs(userId: string): Promise<string[]> {
    const rows = await this.db.query<{ credentialRef: string }>(
      'SELECT credential_ref FROM institutions WHERE user_id = $1',
      [userId],
    );
    return rows.map((row) => row.credentialRef);
  }
}
