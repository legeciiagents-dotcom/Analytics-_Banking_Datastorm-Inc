import type { AccountType, ProviderId, TransactionStatus } from '../../../../shared/types/entities';

export interface LinkTokenResult {
  linkToken: string;
  expiresAt: string;
}

export interface ExchangeResult {
  /** Opaque provider credential. Stored only in the private blob container, never logged or returned. */
  credential: string;
  providerItemId: string;
  institutionName: string;
}

export interface ProviderAccount {
  providerAccountId: string;
  name: string;
  mask: string | null;
  type: AccountType;
  balance: number;
  availableBalance: number | null;
  routingMask: string | null;
}

export interface ProviderTransaction {
  providerTransactionId: string;
  providerAccountId: string;
  /** YYYY-MM-DD */
  date: string;
  description: string;
  category: string;
  /** Signed: negative is money out. */
  amount: number;
  status: TransactionStatus;
}

export type WebhookEventType = 'sync_available' | 'reconnect_required' | 'ignored';

export interface WebhookEvent {
  type: WebhookEventType;
  providerItemId: string | null;
}

export interface WebhookInput {
  rawBody: string;
  headers: { get(name: string): string | null };
}

export interface IAggregationProvider {
  readonly id: ProviderId;
  createLinkToken(input: { userId: string; institutionId?: string }): Promise<LinkTokenResult>;
  exchangePublicToken(publicToken: string): Promise<ExchangeResult>;
  fetchAccounts(credential: string): Promise<ProviderAccount[]>;
  /** `since` is YYYY-MM-DD. */
  fetchTransactions(credential: string, since: string): Promise<ProviderTransaction[]>;
  /** Throws UnauthorizedError when the signature is missing or invalid; BadRequestError for a malformed payload. */
  verifyWebhook(input: WebhookInput): WebhookEvent;
}

export interface IProviderRegistry {
  get(id: ProviderId): IAggregationProvider;
}
