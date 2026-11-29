import type { AccountType } from '../../../../shared/types/entities';
import { BadRequestError } from '../../errors/errorTypes';
import type {
  ExchangeResult,
  LinkTokenResult,
  ProviderAccount,
  ProviderTransaction,
  WebhookEvent,
} from '../interfaces/IAggregationProvider';
import { BaseAggregationProvider, isRecord, linkExpiry, normalizeCategory, readString } from './BaseAggregationProvider';

interface TinkScaled {
  value: { unscaledValue: string; scale: string };
}

interface TinkAccount {
  id: string;
  name: string;
  type: string;
  identifiers?: { iban?: { iban?: string }; sortCode?: { accountNumber?: string } };
  balances?: { booked?: { amount: TinkScaled }; available?: { amount: TinkScaled } };
}

interface TinkTransaction {
  id: string;
  accountId: string;
  amount: TinkScaled;
  dates: { booked?: string; value?: string };
  descriptions: { display?: string; original?: string };
  status: string;
  categories?: { pfm?: { name?: string } };
}

function scaled(amount: TinkScaled | undefined): number | null {
  if (!amount) return null;
  return Number(amount.value.unscaledValue) / 10 ** Number(amount.value.scale);
}

function mapType(type: string): AccountType {
  switch (type) {
    case 'SAVINGS':
      return 'savings';
    case 'CREDIT_CARD':
      return 'credit_card';
    case 'LOAN':
    case 'MORTGAGE':
      return 'loan';
    case 'PENSION':
      return 'retirement';
    case 'INVESTMENT':
      return 'investment';
    case 'CHECKING':
      return 'checking';
    default:
      return 'wallet';
  }
}

export class TinkProvider extends BaseAggregationProvider {
  readonly id = 'tink' as const;

  private authorized<T>(path: string, accessToken: string): Promise<T> {
    return this.requestJson<T>(`${this.config.baseUrl}${path}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  }

  async createLinkToken(input: { userId: string }): Promise<LinkTokenResult> {
    const { clientId } = this.requireCredentials();
    const redirectUri = this.requireValue(this.config.redirectUri);
    const authBase = this.requireValue(this.config.authBaseUrl);
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      market: 'GB',
      locale: 'en_US',
      state: input.userId,
    });
    return { linkToken: `${authBase}/1.0/transactions/connect-accounts?${params.toString()}`, expiresAt: linkExpiry() };
  }

  /** `publicToken` is the authorization code Tink Link returns to the redirect URI. */
  async exchangePublicToken(publicToken: string): Promise<ExchangeResult> {
    const { clientId, clientSecret } = this.requireCredentials();
    const token = await this.requestJson<{ access_token: string }>(`${this.config.baseUrl}/api/v1/oauth/token`, {
      form: {
        code: publicToken,
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
      },
    });
    const credentials = await this.authorized<{ credentials: Array<{ id: string; providerName?: string }> }>(
      '/api/v1/credentials/list',
      token.access_token,
    );
    const first = credentials.credentials[0];
    if (!first) throw new BadRequestError('Tink returned no linked credentials for this code');
    return {
      credential: token.access_token,
      providerItemId: first.id,
      institutionName: first.providerName ?? 'Tink institution',
    };
  }

  async fetchAccounts(credential: string): Promise<ProviderAccount[]> {
    const result = await this.authorized<{ accounts: TinkAccount[] }>('/data/v2/accounts', credential);
    return result.accounts.map((account) => {
      const type = mapType(account.type);
      const liability = type === 'credit_card' || type === 'loan';
      const booked = scaled(account.balances?.booked?.amount) ?? 0;
      const digits = account.identifiers?.iban?.iban ?? account.identifiers?.sortCode?.accountNumber ?? null;
      return {
        providerAccountId: account.id,
        name: account.name,
        mask: digits && digits.length >= 4 ? digits.slice(-4) : null,
        type,
        balance: liability ? -Math.abs(booked) : booked,
        availableBalance: scaled(account.balances?.available?.amount),
        routingMask: null,
      };
    });
  }

  async fetchTransactions(credential: string, since: string): Promise<ProviderTransaction[]> {
    const transactions: ProviderTransaction[] = [];
    let pageToken = '';
    for (let page = 0; page < 20; page += 1) {
      const query = `pageSize=100&bookedDateGte=${since}${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
      const result = await this.authorized<{ transactions: TinkTransaction[]; nextPageToken?: string }>(
        `/data/v2/transactions?${query}`,
        credential,
      );
      for (const txn of result.transactions) {
        transactions.push({
          providerTransactionId: txn.id,
          providerAccountId: txn.accountId,
          date: txn.dates.booked ?? txn.dates.value ?? since,
          description: txn.descriptions.display ?? txn.descriptions.original ?? 'Transaction',
          category: normalizeCategory(txn.categories?.pfm?.name),
          amount: scaled(txn.amount) ?? 0,
          status: txn.status === 'PENDING' ? 'pending' : 'posted',
        });
      }
      if (!result.nextPageToken) break;
      pageToken = result.nextPageToken;
    }
    return transactions;
  }

  protected parseWebhookPayload(payload: Record<string, unknown>): WebhookEvent {
    const content = isRecord(payload.content) ? payload.content : {};
    const providerItemId = readString(content.credentialsId);
    const event = readString(payload.event) ?? '';
    if (event === 'credentials:updated' || event === 'refresh:finished') return { type: 'sync_available', providerItemId };
    if (event === 'credentials:error' || event === 'credentials:disabled') return { type: 'reconnect_required', providerItemId };
    return { type: 'ignored', providerItemId };
  }
}
