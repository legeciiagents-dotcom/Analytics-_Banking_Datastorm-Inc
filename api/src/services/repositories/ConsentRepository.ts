import type { ConsentPurpose, ConsentScope } from '../../../../shared/types/consent';
import type { ProviderId } from '../../../../shared/types/entities';
import type { IDatabaseService } from '../interfaces/IDatabaseService';

export interface ConsentRecord {
  id: string;
  userId: string;
  purpose: ConsentPurpose;
  scopes: ConsentScope[];
  providers: ProviderId[];
  disclosureVersion: string;
  disclosureHash: string;
  grantedAt: string;
  revokedAt: string | null;
}

export type NewConsent = Omit<ConsentRecord, 'grantedAt' | 'revokedAt'>;

export interface ConsentStore {
  listForUser(userId: string): Promise<ConsentRecord[]>;
  findForUser(userId: string, id: string): Promise<ConsentRecord | null>;
  findActive(userId: string, purpose: ConsentPurpose): Promise<ConsentRecord | null>;
  create(consent: NewConsent): Promise<ConsentRecord>;
  /** Stamps the one-time revocation. Returns the updated row, or null when absent or already revoked. */
  revoke(userId: string, id: string): Promise<ConsentRecord | null>;
}

const COLUMNS =
  'id, user_id, purpose, scopes, providers, disclosure_version, disclosure_hash, granted_at, revoked_at';

export class ConsentRepository implements ConsentStore {
  constructor(private readonly db: IDatabaseService) {}

  listForUser(userId: string): Promise<ConsentRecord[]> {
    return this.db.query<ConsentRecord>(
      `SELECT ${COLUMNS} FROM consents WHERE user_id = $1 ORDER BY granted_at DESC`,
      [userId],
    );
  }

  async findForUser(userId: string, id: string): Promise<ConsentRecord | null> {
    const rows = await this.db.query<ConsentRecord>(
      `SELECT ${COLUMNS} FROM consents WHERE user_id = $1 AND id = $2`,
      [userId, id],
    );
    return rows[0] ?? null;
  }

  async findActive(userId: string, purpose: ConsentPurpose): Promise<ConsentRecord | null> {
    const rows = await this.db.query<ConsentRecord>(
      `SELECT ${COLUMNS} FROM consents WHERE user_id = $1 AND purpose = $2 AND revoked_at IS NULL`,
      [userId, purpose],
    );
    return rows[0] ?? null;
  }

  async create(consent: NewConsent): Promise<ConsentRecord> {
    const rows = await this.db.query<ConsentRecord>(
      `INSERT INTO consents (id, user_id, purpose, scopes, providers, disclosure_version, disclosure_hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${COLUMNS}`,
      [
        consent.id,
        consent.userId,
        consent.purpose,
        consent.scopes,
        consent.providers,
        consent.disclosureVersion,
        consent.disclosureHash,
      ],
    );
    return rows[0];
  }

  async revoke(userId: string, id: string): Promise<ConsentRecord | null> {
    const rows = await this.db.query<ConsentRecord>(
      `UPDATE consents SET revoked_at = now()
        WHERE user_id = $1 AND id = $2 AND revoked_at IS NULL
        RETURNING ${COLUMNS}`,
      [userId, id],
    );
    return rows[0] ?? null;
  }
}
