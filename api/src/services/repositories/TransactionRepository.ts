import { randomUUID } from 'node:crypto';
import type { Transaction } from '../../../../shared/types/entities';
import type { TransactionQuery } from '../../../../shared/schemas/validation';
import { BadRequestError } from '../../errors/errorTypes';
import type { IDatabaseService } from '../interfaces/IDatabaseService';
import type { ProviderTransaction } from '../interfaces/IAggregationProvider';

const UPSERT_CHUNK_SIZE = 500;
const CURSOR_PATTERN = /^(\d{4}-\d{2}-\d{2})\|([0-9a-f-]{36})$/i;

function encodeCursor(transaction: Transaction): string {
  return Buffer.from(`${transaction.date}|${transaction.id}`).toString('base64url');
}

function decodeCursor(cursor: string): { date: string; id: string } {
  const match = CURSOR_PATTERN.exec(Buffer.from(cursor, 'base64url').toString('utf8'));
  if (!match) throw new BadRequestError('Invalid cursor');
  return { date: match[1], id: match[2] };
}

export interface TransactionPageResult {
  items: Transaction[];
  nextCursor: string | null;
}

export class TransactionRepository {
  constructor(private readonly db: IDatabaseService) {}

  async pageForAccount(userId: string, accountId: string, query: TransactionQuery): Promise<TransactionPageResult> {
    const params: unknown[] = [userId, accountId];
    const conditions = ['user_id = $1', 'account_id = $2'];
    const bind = (sql: string, value: unknown) => {
      params.push(value);
      conditions.push(sql.replace('?', `$${params.length}`));
    };

    if (query.from) bind('date >= ?::date', query.from);
    if (query.to) bind('date <= ?::date', query.to);
    if (query.category) bind('category = ?', query.category);
    if (query.cursor) {
      const { date, id } = decodeCursor(query.cursor);
      params.push(date, id);
      conditions.push(`(date, id) < ($${params.length - 1}::date, $${params.length}::uuid)`);
    }
    params.push(query.limit + 1);

    const rows = await this.db.query<Transaction>(
      `SELECT id, account_id, date, description, category, amount, status
         FROM transactions
        WHERE ${conditions.join(' AND ')}
        ORDER BY date DESC, id DESC
        LIMIT $${params.length}`,
      params,
    );
    const items = rows.slice(0, query.limit);
    const last = items[items.length - 1];
    return { items, nextCursor: rows.length > query.limit && last ? encodeCursor(last) : null };
  }

  async upsertMany(
    userId: string,
    accountIds: ReadonlyMap<string, string>,
    transactions: readonly ProviderTransaction[],
  ): Promise<void> {
    const unique = new Map<string, { accountId: string; txn: ProviderTransaction }>();
    for (const txn of transactions) {
      const accountId = accountIds.get(txn.providerAccountId);
      if (accountId) unique.set(`${accountId}:${txn.providerTransactionId}`, { accountId, txn });
    }
    const rows = [...unique.values()];

    for (let start = 0; start < rows.length; start += UPSERT_CHUNK_SIZE) {
      const chunk = rows.slice(start, start + UPSERT_CHUNK_SIZE);
      const params: unknown[] = [];
      const tuples = chunk.map(({ accountId, txn }) => {
        params.push(
          randomUUID(),
          accountId,
          userId,
          txn.providerTransactionId,
          txn.date,
          txn.description,
          txn.category,
          txn.amount,
          txn.status,
        );
        const base = params.length - 9;
        return `(${Array.from({ length: 9 }, (_unused, i) => `$${base + i + 1}`).join(', ')})`;
      });
      await this.db.execute(
        `INSERT INTO transactions (id, account_id, user_id, provider_transaction_id, date, description,
                                   category, amount, status)
         VALUES ${tuples.join(', ')}
         ON CONFLICT (account_id, provider_transaction_id) DO UPDATE SET
           date = EXCLUDED.date, description = EXCLUDED.description, category = EXCLUDED.category,
           amount = EXCLUDED.amount, status = EXCLUDED.status, updated_at = NOW()`,
        params,
      );
    }
  }
}
