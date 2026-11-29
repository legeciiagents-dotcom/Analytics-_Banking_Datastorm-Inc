import { DefaultAzureCredential } from '@azure/identity';
import { Pool, types, type PoolConfig } from 'pg';
import { requireSetting, type AppConfig } from '../config';

const OID_DATE = 1082;
const OID_NUMERIC = 1700;
const AZURE_POSTGRES_SCOPE = 'https://ossrdbms-aad.database.windows.net/.default';

/** numeric -> number, date -> 'YYYY-MM-DD' string (no timezone shifting). */
const typeParsers = {
  getTypeParser: ((oid: number, format?: 'text' | 'binary') => {
    if (oid === OID_NUMERIC) return (value: string) => Number.parseFloat(value);
    if (oid === OID_DATE) return (value: string) => value;
    return types.getTypeParser(oid, format as 'text');
  }) as typeof types.getTypeParser,
};

export interface PostgresPoolProvider {
  getPool(): Pool;
}

abstract class LazyPoolProvider implements PostgresPoolProvider {
  private pool: Pool | null = null;

  protected abstract poolConfig(): PoolConfig;

  getPool(): Pool {
    if (!this.pool) {
      this.pool = new Pool({ ...this.poolConfig(), types: typeParsers, max: 10, idleTimeoutMillis: 30_000 });
    }
    return this.pool;
  }
}

export class LocalPostgresPoolProvider extends LazyPoolProvider {
  private readonly connectionString: string;

  constructor(config: AppConfig) {
    super();
    this.connectionString = config.databaseUrl ?? requireSetting('DATABASE_URL');
  }

  protected poolConfig(): PoolConfig {
    return { connectionString: this.connectionString };
  }
}

export class ManagedIdentityPostgresPoolProvider extends LazyPoolProvider {
  private readonly credential = new DefaultAzureCredential();
  private readonly host: string;
  private readonly port: number;
  private readonly database: string;
  private readonly user: string;

  constructor(config: AppConfig) {
    super();
    this.host = config.postgresHost ?? requireSetting('POSTGRES_HOST');
    this.database = config.postgresDatabase ?? requireSetting('POSTGRES_DATABASE');
    this.user = config.postgresEntraUser ?? requireSetting('POSTGRES_ENTRA_USER');
    this.port = config.postgresPort;
  }

  protected poolConfig(): PoolConfig {
    return {
      host: this.host,
      port: this.port,
      database: this.database,
      user: this.user,
      ssl: { rejectUnauthorized: true },
      // Entra access token is the password; pg calls this for every new connection.
      password: async () => {
        const token = await this.credential.getToken(AZURE_POSTGRES_SCOPE);
        return token.token;
      },
    };
  }
}
