import { randomUUID } from 'node:crypto';
import type { AccountType, SpendingCategory, TrendPoint } from '../../../../shared/types/entities';
import type { IDatabaseService } from '../interfaces/IDatabaseService';

export interface AccountBalance {
  type: AccountType;
  balance: number;
}

/** Categories that are money movement, not spending. */
const NON_SPENDING_CATEGORIES = ['Income', 'Transfer'];

export class AnalyticsRepository {
  constructor(private readonly db: IDatabaseService) {}

  balancesForUser(userId: string): Promise<AccountBalance[]> {
    return this.db.query<AccountBalance>('SELECT type, balance FROM accounts WHERE user_id = $1', [userId]);
  }

  /** `periodStart` is the first day of the month (YYYY-MM-01). */
  spendingByCategory(userId: string, periodStart: string): Promise<SpendingCategory[]> {
    return this.db.query<SpendingCategory>(
      `SELECT category, SUM(-amount) AS amount
         FROM transactions
        WHERE user_id = $1
          AND amount < 0
          AND category <> ALL($2::text[])
          AND date >= $3::date
          AND date < ($3::date + INTERVAL '1 month')
        GROUP BY category
        ORDER BY amount DESC`,
      [userId, NON_SPENDING_CATEGORIES, periodStart],
    );
  }

  async upsertSnapshot(
    userId: string,
    snapshotDate: string,
    totals: { netWorth: number; assets: number; liabilities: number },
  ): Promise<void> {
    await this.db.execute(
      `INSERT INTO analytics_snapshots (id, user_id, snapshot_date, net_worth, assets, liabilities)
       VALUES ($1, $2, $3::date, $4, $5, $6)
       ON CONFLICT (user_id, snapshot_date) DO UPDATE SET
         net_worth = EXCLUDED.net_worth, assets = EXCLUDED.assets,
         liabilities = EXCLUDED.liabilities, updated_at = NOW()`,
      [randomUUID(), userId, snapshotDate, totals.netWorth, totals.assets, totals.liabilities],
    );
  }

  /** Latest snapshot value per month since `sinceDate` (YYYY-MM-DD). */
  listMonthlyTrend(userId: string, sinceDate: string): Promise<TrendPoint[]> {
    return this.db.query<TrendPoint>(
      `SELECT DISTINCT ON (to_char(snapshot_date, 'YYYY-MM'))
              to_char(snapshot_date, 'YYYY-MM') AS month, net_worth AS value
         FROM analytics_snapshots
        WHERE user_id = $1 AND snapshot_date >= $2::date
        ORDER BY to_char(snapshot_date, 'YYYY-MM'), snapshot_date DESC`,
      [userId, sinceDate],
    );
  }

  async netWorthBefore(userId: string, beforeDate: string): Promise<number | null> {
    const rows = await this.db.query<{ netWorth: number }>(
      `SELECT net_worth FROM analytics_snapshots
        WHERE user_id = $1 AND snapshot_date < $2::date
        ORDER BY snapshot_date DESC LIMIT 1`,
      [userId, beforeDate],
    );
    return rows[0]?.netWorth ?? null;
  }

  async deleteAllForUser(userId: string): Promise<number> {
    return this.db.execute('DELETE FROM analytics_snapshots WHERE user_id = $1', [userId]);
  }
}
