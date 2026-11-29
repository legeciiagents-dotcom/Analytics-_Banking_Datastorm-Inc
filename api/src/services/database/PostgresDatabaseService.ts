import type { PoolClient, QueryResult } from 'pg';
import type { IDatabaseService, Row } from '../interfaces/IDatabaseService';
import { PostgresCrud } from './PostgresCrud';
import type { PostgresPoolProvider } from './poolProviders';

/** Bound to one connection inside BEGIN/COMMIT; nested transaction() joins the outer one. */
class PostgresTransactionScope extends PostgresCrud {
  constructor(private readonly client: PoolClient) {
    super();
  }

  protected run(text: string, values: readonly unknown[]): Promise<QueryResult<Row>> {
    return this.client.query<Row>(text, [...values]);
  }

  transaction<T>(fn: (trx: IDatabaseService) => Promise<T>): Promise<T> {
    return fn(this);
  }
}

export class PostgresDatabaseService extends PostgresCrud {
  constructor(private readonly provider: PostgresPoolProvider) {
    super();
  }

  protected run(text: string, values: readonly unknown[]): Promise<QueryResult<Row>> {
    return this.provider.getPool().query<Row>(text, [...values]);
  }

  async transaction<T>(fn: (trx: IDatabaseService) => Promise<T>): Promise<T> {
    const client = await this.provider.getPool().connect();
    try {
      await client.query('BEGIN');
      const result = await fn(new PostgresTransactionScope(client));
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
