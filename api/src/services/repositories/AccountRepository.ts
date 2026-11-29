import { randomUUID } from 'node:crypto';
import type { Account } from '../../../../shared/types/entities';
import type { IDatabaseService } from '../interfaces/IDatabaseService';
import type { ProviderAccount } from '../interfaces/IAggregationProvider';

const ACCOUNT_SELECT = `
  SELECT a.id, a.institution_id, i.name AS institution_name, i.provider, a.name, a.mask, a.type,
         a.balance, a.available_balance, a.routing_mask,
         CASE WHEN i.status = 'connected' THEN 'synced' ELSE 'needs_reconnect' END AS status,
         a.last_synced_at
    FROM accounts a
    JOIN institutions i ON i.id = a.institution_id`;

export class AccountRepository {
  constructor(private readonly db: IDatabaseService) {}

  listForUser(userId: string): Promise<Account[]> {
    return this.db.query<Account>(`${ACCOUNT_SELECT} WHERE a.user_id = $1 ORDER BY a.type, a.name`, [userId]);
  }

  async findForUser(userId: string, id: string): Promise<Account | null> {
    const rows = await this.db.query<Account>(`${ACCOUNT_SELECT} WHERE a.user_id = $1 AND a.id = $2`, [
      userId,
      id,
    ]);
    return rows[0] ?? null;
  }

  /** Upserts by (institution, provider account id) and returns provider account id -> account id. */
  async upsertMany(
    userId: string,
    institutionId: string,
    accounts: readonly ProviderAccount[],
    syncedAt: string,
  ): Promise<Map<string, string>> {
    const ids = new Map<string, string>();
    for (const account of accounts) {
      const rows = await this.db.query<{ id: string; providerAccountId: string }>(
        `INSERT INTO accounts (id, institution_id, user_id, provider_account_id, name, mask, type,
                               balance, available_balance, routing_mask, last_synced_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (institution_id, provider_account_id) DO UPDATE SET
           name = EXCLUDED.name, mask = EXCLUDED.mask, type = EXCLUDED.type, balance = EXCLUDED.balance,
           available_balance = EXCLUDED.available_balance, routing_mask = EXCLUDED.routing_mask,
           last_synced_at = EXCLUDED.last_synced_at, updated_at = NOW()
         RETURNING id, provider_account_id`,
        [
          randomUUID(),
          institutionId,
          userId,
          account.providerAccountId,
          account.name,
          account.mask,
          account.type,
          account.balance,
          account.availableBalance,
          account.routingMask,
          syncedAt,
        ],
      );
      if (rows[0]) ids.set(rows[0].providerAccountId, rows[0].id);
    }
    return ids;
  }
}
