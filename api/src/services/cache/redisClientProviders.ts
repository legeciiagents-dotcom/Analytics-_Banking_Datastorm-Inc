import { DefaultAzureCredential } from '@azure/identity';
import { Redis, type RedisOptions } from 'ioredis';
import { requireSetting, type AppConfig } from '../config';
import { getLogger } from '../../utils/logger';

const AZURE_REDIS_SCOPE = 'https://redis.azure.com/.default';
const TOKEN_REFRESH_MARGIN_MS = 5 * 60 * 1000;
const logger = getLogger('redis');

const BASE_OPTIONS: RedisOptions = {
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  commandTimeout: 2000,
  connectTimeout: 2000,
  retryStrategy: (attempt) => Math.min(attempt * 200, 5000),
};

function attachErrorLogging(client: Redis): Redis {
  // Without a listener, ioredis surfaces connection errors as unhandled 'error' events.
  client.on('error', (err: Error) => logger.warn({ err }, 'Redis connection error'));
  return client;
}

/** Constructors never throw (Enhancement service); configuration is checked when a client is requested. */
export interface RedisClientProvider {
  getClient(): Promise<Redis>;
}

export class LocalRedisClientProvider implements RedisClientProvider {
  private client: Redis | null = null;

  constructor(private readonly config: AppConfig) {}

  async getClient(): Promise<Redis> {
    if (!this.client) {
      const url = this.config.redisUrl ?? requireSetting('REDIS_URL');
      this.client = attachErrorLogging(new Redis(url, BASE_OPTIONS));
    }
    return this.client;
  }
}

export class ManagedIdentityRedisClientProvider implements RedisClientProvider {
  private client: Redis | null = null;
  private tokenExpiresAt = 0;
  private readonly credential = new DefaultAzureCredential();

  constructor(private readonly config: AppConfig) {}

  async getClient(): Promise<Redis> {
    if (this.client && Date.now() < this.tokenExpiresAt - TOKEN_REFRESH_MARGIN_MS) {
      return this.client;
    }
    const host = this.config.redisHost ?? requireSetting('REDIS_HOST');
    const username = this.config.redisEntraUsername ?? requireSetting('REDIS_ENTRA_USERNAME');
    const token = await this.credential.getToken(AZURE_REDIS_SCOPE);
    this.client?.disconnect();
    this.client = attachErrorLogging(
      new Redis({
        ...BASE_OPTIONS,
        host,
        port: this.config.redisPort,
        username,
        password: token.token,
        tls: { servername: host },
      }),
    );
    this.tokenExpiresAt = token.expiresOnTimestamp;
    return this.client;
  }
}
