import { createHmac, timingSafeEqual } from 'node:crypto';
import type { ProviderId } from '../../../../shared/types/entities';
import { BadRequestError, ProviderError, ProviderUnavailableError, UnauthorizedError } from '../../errors/errorTypes';
import { getLogger } from '../../utils/logger';
import type { ProviderConfig } from '../config';
import type {
  ExchangeResult,
  IAggregationProvider,
  LinkTokenResult,
  ProviderAccount,
  ProviderTransaction,
  WebhookEvent,
  WebhookInput,
} from '../interfaces/IAggregationProvider';

const REQUEST_TIMEOUT_MS = 10_000;
const LINK_TTL_MS = 10 * 60 * 1000;
const logger = getLogger('provider');

export interface RequestOptions {
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  /** JSON body. */
  json?: unknown;
  /** application/x-www-form-urlencoded body. */
  form?: Record<string, string>;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

export function lastFour(value: string | null | undefined): string | null {
  return value && value.length >= 4 ? value.slice(-4) : null;
}

export function linkExpiry(): string {
  return new Date(Date.now() + LINK_TTL_MS).toISOString();
}

export function epochSecondsToDate(seconds: number): string {
  return new Date(seconds * 1000).toISOString().slice(0, 10);
}

const CATEGORY_ALIASES: Record<string, string> = {
  FOOD_AND_DRINK: 'Dining',
  FOOD_AND_DINING: 'Dining',
  GENERAL_MERCHANDISE: 'Shopping',
  TRANSPORTATION: 'Transport',
  RENT_AND_UTILITIES: 'Utilities',
  TRANSFER_IN: 'Transfer',
  TRANSFER_OUT: 'Transfer',
  PAYROLL: 'Income',
};

/** Normalises provider category labels to the app's Title Case vocabulary. */
export function normalizeCategory(raw: string | null | undefined): string {
  if (!raw) return 'Uncategorized';
  const key = raw.trim().toUpperCase().replace(/[\s&-]+/g, '_');
  const alias = CATEGORY_ALIASES[key];
  if (alias) return alias;
  return raw
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/**
 * Shared plumbing for provider adapters. Constructors never throw (providers are Enhancement-class);
 * missing credentials surface as ProviderUnavailableError from the methods.
 */
export abstract class BaseAggregationProvider implements IAggregationProvider {
  abstract readonly id: ProviderId;
  protected readonly signatureHeader: string = 'x-webhook-signature';

  constructor(protected readonly config: ProviderConfig) {}

  abstract createLinkToken(input: { userId: string; institutionId?: string }): Promise<LinkTokenResult>;
  abstract exchangePublicToken(publicToken: string): Promise<ExchangeResult>;
  abstract fetchAccounts(credential: string): Promise<ProviderAccount[]>;
  abstract fetchTransactions(credential: string, since: string): Promise<ProviderTransaction[]>;
  protected abstract parseWebhookPayload(payload: Record<string, unknown>): WebhookEvent;

  protected requireCredentials(): { clientId: string; clientSecret: string } {
    const { clientId, clientSecret } = this.config;
    if (!clientId || !clientSecret) throw new ProviderUnavailableError(this.id);
    return { clientId, clientSecret };
  }

  protected requireValue(value: string | undefined): string {
    if (!value) throw new ProviderUnavailableError(this.id);
    return value;
  }

  protected basicAuth(): string {
    const { clientId, clientSecret } = this.requireCredentials();
    return `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`;
  }

  protected async requestJson<T>(url: string, options: RequestOptions = {}): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json', ...options.headers };
    let body: string | undefined;
    if (options.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.json);
    } else if (options.form) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      body = new URLSearchParams(options.form).toString();
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method: options.method ?? (body ? 'POST' : 'GET'),
        headers,
        body,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      logger.warn({ provider: this.id, err }, 'Provider request failed');
      throw new ProviderError(this.id, `Could not reach provider '${this.id}'`);
    }

    if (!response.ok) {
      logger.warn({ provider: this.id, status: response.status }, 'Provider returned an error status');
      throw new ProviderError(this.id, `Provider '${this.id}' request failed (${response.status})`, {
        reauthRequired: response.status === 401 || response.status === 403,
      });
    }
    return (await response.json()) as T;
  }

  verifyWebhook({ rawBody, headers }: WebhookInput): WebhookEvent {
    const secret = this.config.webhookSecret;
    const provided = headers.get(this.signatureHeader);
    if (!secret || !provided) throw new UnauthorizedError('Invalid webhook signature');

    const expected = createHmac('sha256', secret).update(rawBody).digest();
    const actual = Buffer.from(provided.replace(/^sha256=/i, ''), 'hex');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      throw new UnauthorizedError('Invalid webhook signature');
    }

    let payload: unknown;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      throw new BadRequestError('Webhook payload must be valid JSON');
    }
    if (!isRecord(payload)) throw new BadRequestError('Webhook payload must be a JSON object');
    return this.parseWebhookPayload(payload);
  }
}
