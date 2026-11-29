import { PROVIDER_IDS, type ProviderId } from '../../../shared/types/entities';

export interface ProviderConfig {
  baseUrl: string;
  authBaseUrl: string | undefined;
  clientId: string | undefined;
  clientSecret: string | undefined;
  appKey: string | undefined;
  webhookSecret: string | undefined;
  redirectUri: string | undefined;
}

export interface AppConfig {
  environment: string;
  // Local emulators (Development only)
  databaseUrl: string | undefined;
  storageConnectionString: string | undefined;
  redisUrl: string | undefined;
  // Azure managed-identity resources (every other environment)
  postgresHost: string | undefined;
  postgresPort: number;
  postgresDatabase: string | undefined;
  postgresEntraUser: string | undefined;
  storageAccount: string | undefined;
  redisHost: string | undefined;
  redisPort: number;
  redisEntraUsername: string | undefined;
  // API login
  jwtSecret: string | undefined;
  jwtIssuer: string;
  jwtAudience: string;
  jwtTtlSeconds: number;
  // Aggregation providers (Enhancement)
  providers: Record<ProviderId, ProviderConfig>;
}

type Env = Record<string, string | undefined>;

interface ProviderDefaults {
  development: { baseUrl: string; authBaseUrl?: string };
  production: { baseUrl: string; authBaseUrl?: string };
}

const PROVIDER_DEFAULTS: Record<ProviderId, ProviderDefaults> = {
  plaid: {
    development: { baseUrl: 'https://sandbox.plaid.com' },
    production: { baseUrl: 'https://production.plaid.com' },
  },
  mx: {
    development: { baseUrl: 'https://int-api.mx.com' },
    production: { baseUrl: 'https://api.mx.com' },
  },
  finicity: {
    development: { baseUrl: 'https://api.finicity.com' },
    production: { baseUrl: 'https://api.finicity.com' },
  },
  tink: {
    development: { baseUrl: 'https://api.tink.com', authBaseUrl: 'https://link.tink.com' },
    production: { baseUrl: 'https://api.tink.com', authBaseUrl: 'https://link.tink.com' },
  },
  truelayer: {
    development: {
      baseUrl: 'https://api.truelayer-sandbox.com',
      authBaseUrl: 'https://auth.truelayer-sandbox.com',
    },
    production: { baseUrl: 'https://api.truelayer.com', authBaseUrl: 'https://auth.truelayer.com' },
  },
  akoya: {
    development: {
      baseUrl: 'https://sandbox-products.ddp.akoya.com',
      authBaseUrl: 'https://sandbox-idp.ddp.akoya.com',
    },
    production: { baseUrl: 'https://products.ddp.akoya.com', authBaseUrl: 'https://idp.ddp.akoya.com' },
  },
};

export function requireSetting(name: string, env: Env = process.env): string {
  const value = env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optionalInt(value: string | undefined, fallback: number): number {
  const parsed = value ? Number.parseInt(value, 10) : Number.NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function loadProviderConfig(id: ProviderId, isDevelopment: boolean, env: Env): ProviderConfig {
  const prefix = id.toUpperCase();
  const defaults = PROVIDER_DEFAULTS[id][isDevelopment ? 'development' : 'production'];
  return {
    baseUrl: env[`${prefix}_BASE_URL`] || defaults.baseUrl,
    authBaseUrl: env[`${prefix}_AUTH_URL`] || defaults.authBaseUrl,
    clientId: env[`${prefix}_CLIENT_ID`] || undefined,
    clientSecret: env[`${prefix}_CLIENT_SECRET`] || undefined,
    appKey: env[`${prefix}_APP_KEY`] || undefined,
    webhookSecret: env[`${prefix}_WEBHOOK_SECRET`] || undefined,
    redirectUri: env[`${prefix}_REDIRECT_URI`] || undefined,
  };
}

/** Reads the environment once. Defaults to Production; never to Development. */
export function loadConfig(env: Env = process.env): AppConfig {
  const environment = env.AZURE_FUNCTIONS_ENVIRONMENT ?? 'Production';
  const isDevelopment = environment === 'Development';
  const providers = Object.fromEntries(
    PROVIDER_IDS.map((id) => [id, loadProviderConfig(id, isDevelopment, env)]),
  ) as Record<ProviderId, ProviderConfig>;

  return {
    environment,
    databaseUrl: env.DATABASE_URL,
    storageConnectionString: env.STORAGE_CONNECTION_STRING,
    redisUrl: env.REDIS_URL,
    postgresHost: env.POSTGRES_HOST,
    postgresPort: optionalInt(env.POSTGRES_PORT, 5432),
    postgresDatabase: env.POSTGRES_DATABASE,
    postgresEntraUser: env.POSTGRES_ENTRA_USER,
    storageAccount: env.AZURE_STORAGE_ACCOUNT,
    redisHost: env.REDIS_HOST,
    redisPort: optionalInt(env.REDIS_PORT, 6380),
    redisEntraUsername: env.REDIS_ENTRA_USERNAME,
    jwtSecret: env.JWT_SECRET,
    jwtIssuer: env.JWT_ISSUER || 'analytics-banking-api',
    jwtAudience: env.JWT_AUDIENCE || 'analytics-banking-web',
    jwtTtlSeconds: optionalInt(env.JWT_TTL_SECONDS, 3600),
    providers,
  };
}
