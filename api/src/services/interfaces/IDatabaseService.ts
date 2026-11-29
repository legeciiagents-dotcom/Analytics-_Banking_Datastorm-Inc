export type Row = Record<string, unknown>;

export interface QueryOptions {
  limit?: number;
  offset?: number;
  orderBy?: string;
  orderDirection?: 'asc' | 'desc';
  filter?: Record<string, unknown>;
}

export interface IDatabaseService {
  findAll<T>(collection: string, options?: QueryOptions): Promise<T[]>;
  findById<T>(collection: string, id: string): Promise<T | null>;
  findOne<T>(collection: string, filter: Record<string, unknown>): Promise<T | null>;
  create<T extends object>(collection: string, data: T): Promise<T>;
  update<T extends object>(collection: string, id: string, data: Partial<T>): Promise<T | null>;
  delete(collection: string, id: string): Promise<boolean>;
  count(collection: string, filter?: Record<string, unknown>): Promise<number>;
  /** Parameterised SQL (snake_case columns). Rows come back camelCase with dates as strings. */
  query<T>(sql: string, params?: readonly unknown[]): Promise<T[]>;
  /** Parameterised DML. Returns the affected row count. */
  execute(sql: string, params?: readonly unknown[]): Promise<number>;
  healthCheck(): Promise<boolean>;
  /** All-or-nothing unit of work; the callback receives a service bound to the transaction. */
  transaction<T>(fn: (trx: IDatabaseService) => Promise<T>): Promise<T>;
}
