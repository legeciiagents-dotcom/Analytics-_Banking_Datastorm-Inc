/**
 * Collection -> table mapping used by IDatabaseService CRUD helpers.
 *
 * | collection            | table                 |
 * |-----------------------|-----------------------|
 * | users                 | users                 |
 * | institutions          | institutions          |
 * | accounts              | accounts              |
 * | transactions          | transactions          |
 * | analytics_snapshots   | analytics_snapshots   |
 *
 * Provider credentials are not a table: they are blobs in the `provider-credentials` container,
 * referenced by `institutions.credential_ref`.
 */
export const COLLECTIONS = {
  users: 'users',
  institutions: 'institutions',
  accounts: 'accounts',
  transactions: 'transactions',
  analyticsSnapshots: 'analytics_snapshots',
} as const;

const TABLES: ReadonlySet<string> = new Set(Object.values(COLLECTIONS));

export function collectionToTable(collection: string): string {
  if (!TABLES.has(collection)) {
    throw new Error(`Unknown collection: ${collection}`);
  }
  return collection;
}

const COLUMN_PATTERN = /^[a-z][a-zA-Z0-9]*$/;

export function toSnake(name: string): string {
  if (!COLUMN_PATTERN.test(name)) {
    throw new Error(`Invalid column name: ${name}`);
  }
  return name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function toCamel(name: string): string {
  return name.replace(/_([a-z0-9])/g, (_match, letter: string) => letter.toUpperCase());
}

export function rowToCamel<T>(row: Record<string, unknown>): T {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    result[toCamel(key)] = value instanceof Date ? value.toISOString() : value;
  }
  return result as T;
}
