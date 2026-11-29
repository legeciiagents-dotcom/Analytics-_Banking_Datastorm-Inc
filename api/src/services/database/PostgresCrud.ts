import type { QueryResult } from 'pg';
import { BadRequestError, ConflictError } from '../../errors/errorTypes';
import type { IDatabaseService, QueryOptions, Row } from '../interfaces/IDatabaseService';
import { collectionToTable, rowToCamel, toSnake } from './collections';

const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';

function hasCode(error: unknown): error is { code: string } {
  return typeof error === 'object' && error !== null && typeof (error as { code?: unknown }).code === 'string';
}

function mapDbError(error: unknown): unknown {
  if (hasCode(error) && error.code === UNIQUE_VIOLATION) {
    return new ConflictError('A record with this value already exists');
  }
  if (hasCode(error) && error.code === FOREIGN_KEY_VIOLATION) {
    return new BadRequestError('Referenced record does not exist');
  }
  return error;
}

/** Shared CRUD/query logic; subclasses supply the connection (pool or transaction client). */
export abstract class PostgresCrud implements IDatabaseService {
  protected abstract run(text: string, values: readonly unknown[]): Promise<QueryResult<Row>>;
  abstract transaction<T>(fn: (trx: IDatabaseService) => Promise<T>): Promise<T>;

  private async exec(text: string, values: readonly unknown[] = []): Promise<QueryResult<Row>> {
    try {
      return await this.run(text, values);
    } catch (error) {
      throw mapDbError(error);
    }
  }

  private buildWhere(filter: Record<string, unknown> | undefined, startIndex = 1) {
    const entries = Object.entries(filter ?? {});
    const clause = entries.map(([key], i) => `${toSnake(key)} = $${startIndex + i}`).join(' AND ');
    return { clause: clause ? ` WHERE ${clause}` : '', values: entries.map(([, value]) => value) };
  }

  async findAll<T>(collection: string, options: QueryOptions = {}): Promise<T[]> {
    const table = collectionToTable(collection);
    const where = this.buildWhere(options.filter);
    const orderBy = toSnake(options.orderBy ?? 'createdAt');
    const direction = options.orderDirection === 'asc' ? 'ASC' : 'DESC';
    const limit = options.limit ?? 100;
    const offset = options.offset ?? 0;
    const n = where.values.length;
    const result = await this.exec(
      `SELECT * FROM ${table}${where.clause} ORDER BY ${orderBy} ${direction} LIMIT $${n + 1} OFFSET $${n + 2}`,
      [...where.values, limit, offset],
    );
    return result.rows.map((row) => rowToCamel<T>(row));
  }

  async findById<T>(collection: string, id: string): Promise<T | null> {
    const result = await this.exec(`SELECT * FROM ${collectionToTable(collection)} WHERE id = $1`, [id]);
    return result.rows[0] ? rowToCamel<T>(result.rows[0]) : null;
  }

  async findOne<T>(collection: string, filter: Record<string, unknown>): Promise<T | null> {
    const where = this.buildWhere(filter);
    const result = await this.exec(
      `SELECT * FROM ${collectionToTable(collection)}${where.clause} LIMIT 1`,
      where.values,
    );
    return result.rows[0] ? rowToCamel<T>(result.rows[0]) : null;
  }

  async create<T extends object>(collection: string, data: T): Promise<T> {
    const entries = Object.entries(data).filter(([key]) => key !== 'createdAt' && key !== 'updatedAt');
    const columns = entries.map(([key]) => toSnake(key));
    const placeholders = entries.map((_entry, i) => `$${i + 1}`);
    const result = await this.exec(
      `INSERT INTO ${collectionToTable(collection)} (${columns.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING *`,
      entries.map(([, value]) => value),
    );
    return rowToCamel<T>(result.rows[0]);
  }

  async update<T extends object>(collection: string, id: string, data: Partial<T>): Promise<T | null> {
    const entries = Object.entries(data).filter(
      ([key]) => key !== 'id' && key !== 'createdAt' && key !== 'updatedAt',
    );
    const sets = entries.map(([key], i) => `${toSnake(key)} = $${i + 1}`);
    const result = await this.exec(
      `UPDATE ${collectionToTable(collection)} SET ${[...sets, 'updated_at = NOW()'].join(', ')} WHERE id = $${entries.length + 1} RETURNING *`,
      [...entries.map(([, value]) => value), id],
    );
    return result.rows[0] ? rowToCamel<T>(result.rows[0]) : null;
  }

  async delete(collection: string, id: string): Promise<boolean> {
    const result = await this.exec(`DELETE FROM ${collectionToTable(collection)} WHERE id = $1`, [id]);
    return (result.rowCount ?? 0) > 0;
  }

  async count(collection: string, filter?: Record<string, unknown>): Promise<number> {
    const where = this.buildWhere(filter);
    const result = await this.exec(
      `SELECT COUNT(*)::int AS count FROM ${collectionToTable(collection)}${where.clause}`,
      where.values,
    );
    return Number(result.rows[0]?.count ?? 0);
  }

  async query<T>(sql: string, params: readonly unknown[] = []): Promise<T[]> {
    const result = await this.exec(sql, params);
    return result.rows.map((row) => rowToCamel<T>(row));
  }

  async execute(sql: string, params: readonly unknown[] = []): Promise<number> {
    const result = await this.exec(sql, params);
    return result.rowCount ?? 0;
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.run('SELECT 1', []);
      return true;
    } catch {
      return false;
    }
  }
}
