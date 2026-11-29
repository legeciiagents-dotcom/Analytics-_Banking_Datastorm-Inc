import { getLogger } from '../utils/logger';
import { NoopCacheService, RedisCacheService } from './cache/RedisCacheService';
import {
  LocalRedisClientProvider,
  ManagedIdentityRedisClientProvider,
  type RedisClientProvider,
} from './cache/redisClientProviders';
import { loadConfig, requireSetting, type AppConfig } from './config';
import { PostgresDatabaseService } from './database/PostgresDatabaseService';
import {
  LocalPostgresPoolProvider,
  ManagedIdentityPostgresPoolProvider,
  type PostgresPoolProvider,
} from './database/poolProviders';
import { JwtAuthService } from './auth/JwtAuthService';
import type { IAuthService } from './interfaces/IAuthService';
import type { IBlobStorageService } from './interfaces/IBlobStorageService';
import type { ICacheService } from './interfaces/ICacheService';
import type { IDatabaseService } from './interfaces/IDatabaseService';
import type { IProviderRegistry } from './interfaces/IAggregationProvider';
import { ProviderRegistry } from './providers/ProviderRegistry';
import { createRepositories, type Repositories } from './repositories';
import {
  AzuriteBlobClientProvider,
  ManagedIdentityBlobClientProvider,
  type BlobClientProvider,
} from './storage/blobClientProviders';
import { BlobStorageService } from './storage/BlobStorageService';

const logger = getLogger('registry');

export interface ServiceRegistry {
  database: IDatabaseService;
  storage: IBlobStorageService;
  cache: ICacheService;
  auth: IAuthService;
  providers: IProviderRegistry;
  repositories: Repositories;
}

let services: ServiceRegistry | null = null;

export function registerServices(registry: ServiceRegistry): void {
  services = registry;
}

export function clearServices(): void {
  services = null;
}

/** Lazily initialises concrete services from the environment when nothing was pre-registered. */
export function getServices(): ServiceRegistry {
  services ??= initializeServices();
  return services;
}

function createCache(config: AppConfig, isDevelopment: boolean): ICacheService {
  // Enhancement service: construction problems degrade to a no-op cache instead of failing startup.
  try {
    const provider: RedisClientProvider = isDevelopment
      ? new LocalRedisClientProvider(config)
      : new ManagedIdentityRedisClientProvider(config);
    return new RedisCacheService(provider);
  } catch (err) {
    logger.warn({ err }, 'Cache unavailable; continuing without it');
    return new NoopCacheService();
  }
}

/**
 * Composition root. The only place that inspects the environment: exactly 'Development' selects local
 * emulators; anything else selects managed identity and fails startup on invalid configuration.
 */
export function initializeServices(config: AppConfig = loadConfig()): ServiceRegistry {
  const isDevelopment = config.environment === 'Development';

  const poolProvider: PostgresPoolProvider = isDevelopment
    ? new LocalPostgresPoolProvider(config)
    : new ManagedIdentityPostgresPoolProvider(config);
  const blobProvider: BlobClientProvider = isDevelopment
    ? new AzuriteBlobClientProvider(config)
    : new ManagedIdentityBlobClientProvider(config);

  const database = new PostgresDatabaseService(poolProvider);
  const storage = new BlobStorageService(blobProvider);
  const cache = createCache(config, isDevelopment);
  const repositories = createRepositories(database);
  const auth = new JwtAuthService(repositories.users, {
    secret: config.jwtSecret ?? requireSetting('JWT_SECRET'),
    issuer: config.jwtIssuer,
    audience: config.jwtAudience,
    ttlSeconds: config.jwtTtlSeconds,
  });

  return { database, storage, cache, auth, providers: new ProviderRegistry(config), repositories };
}
