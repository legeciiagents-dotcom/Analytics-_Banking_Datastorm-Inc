import type { Redis } from 'ioredis';
import type { ICacheService } from '../interfaces/ICacheService';
import { getLogger } from '../../utils/logger';
import type { RedisClientProvider } from './redisClientProviders';

const logger = getLogger('cache');
const DEFAULT_TTL_SECONDS = 300;

/** Enhancement service: every failure degrades to a cache miss / no-op. */
export class RedisCacheService implements ICacheService {
  constructor(private readonly provider: RedisClientProvider) {}

  /** Fails fast while Redis is down instead of letting each command wait out its timeout. */
  private async ready(): Promise<Redis> {
    const client = await this.provider.getClient();
    if (client.status === 'wait') await client.connect();
    if (client.status !== 'ready') throw new Error('Redis is not connected');
    return client;
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await (await this.ready()).get(key);
      return raw === null ? null : (JSON.parse(raw) as T);
    } catch (err) {
      logger.warn({ err, key }, 'Cache get failed; treating as miss');
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds = DEFAULT_TTL_SECONDS): Promise<void> {
    try {
      await (await this.ready()).set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (err) {
      logger.warn({ err, key }, 'Cache set failed; continuing without cache');
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await (await this.ready()).del(key);
    } catch (err) {
      logger.warn({ err, key }, 'Cache delete failed');
    }
  }

  async clear(pattern: string): Promise<void> {
    try {
      const client = await this.ready();
      let cursor = '0';
      do {
        const [next, keys] = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
        cursor = next;
        if (keys.length > 0) await client.del(...keys);
      } while (cursor !== '0');
    } catch (err) {
      logger.warn({ err, pattern }, 'Cache clear failed');
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      return (await (await this.ready()).ping()) === 'PONG';
    } catch {
      return false;
    }
  }
}

export class NoopCacheService implements ICacheService {
  async get<T>(_key: string): Promise<T | null> {
    return null;
  }
  async set<T>(_key: string, _value: T, _ttlSeconds?: number): Promise<void> {}
  async delete(_key: string): Promise<void> {}
  async clear(_pattern: string): Promise<void> {}
  async healthCheck(): Promise<boolean> {
    return false;
  }
}
