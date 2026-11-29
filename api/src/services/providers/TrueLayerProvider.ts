import type { AccountType } from '../../../../shared/types/entities';
import { BadRequestError } from '../../errors/errorTypes';
import type {
  ExchangeResult,
  LinkTokenResult,
  ProviderAccount,
  ProviderTransaction,
  WebhookEvent,
} from '../interfaces/IAggregationProvider';
import { BaseAggregationProvider, lastFour, linkExpiry, normalizeCategory, readString } from './BaseAggregationProvider';

interface TrueLayerAccount {
  account_id: string;
  account_type: string;
  display_name: string;
  account_number?: { number?: string; sort_code?: string };
}

interface TrueLayerBalance {
  current: number;
  available?: number;
}

interface TrueLayerTransaction {
  transaction_id: string;
  timestamp: string;
  description: string;
  amount: number;
  transaction_classification?: string[];
}

const SCOPES = 'info accounts balance transactions offline_access';

function mapType(type: string): AccountType {
  return type === 'SAVINGS' ? 'savings' : 'checking';
}

export class TrueLayerProvider extends BaseAggregationProvider {
  readonly id = 'truelayer' as const;

  private get authBase(): string {
    return this.requireValue(this.config.authBaseUrl);
  }

  private tokenRequest(form: Record<string, string>): Promise<{ access_token: string; refresh_token?: string }> {
    const { clientId, clientSecret } = this.requireCredentials();
    return this.requestJson(`${this.authBase}/connect/token`, {
      json: { client_id: clientId, client_secret: clientSecret, ...form },
    });
  }

  private data<T>(path: string, accessToken: string): Promise<T> {
    return this.requestJson<T>(`${this.config.baseUrl}${path}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  }

  /** The stored credential is the long-lived refresh token; each call mints a fresh access token. */
  private async accessToken(credential: string): Promise<string> {
    const token = await this.tokenRequest({ grant_type: 'refresh_token', refresh_token: credential });
    return token.access_token;
  }

  async createLinkToken(input: { userId: string }): Promise<LinkTokenResult> {
    const { clientId } = this.requireCredentials();
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      scope: SCOPES,
      redirect_uri: this.requireValue(this.config.redirectUri),
      providers: 'uk-ob-all uk-oauth-all',
      state: input.userId,
    });
    return { linkToken: `${this.authBase}/?${params.toString()}`, expiresAt: linkExpiry() };
  }

  /** `publicToken` is the authorization code TrueLayer returns to the redirect URI. */
  async exchangePublicToken(publicToken: string): Promise<ExchangeResult> {
    const token = await this.tokenRequest({
      grant_type: 'authorization_code',
      redirect_uri: this.requireValue(this.config.redirectUri),
      code: publicToken,
    });
    if (!token.refresh_token) throw new BadRequestError('TrueLayer did not return a refresh token');
    const me = await this.data<{ results: Array<{ credentials_id: string; provider?: { display_name?: string } }> }>(
      '/data/v1/me',
      token.access_token,
    );
    const first = me.results[0];
    if (!first) throw new BadRequestError('TrueLayer returned no linked credentials for this code');
    return {
      credential: token.refresh_token,
      providerItemId: first.credentials_id,
      institutionName: first.provider?.display_name ?? 'TrueLayer institution',
    };
  }

  async fetchAccounts(credential: string): Promise<ProviderAccount[]> {
    return this.accountsWithToken(await this.accessToken(credential));
  }

  private async accountsWithToken(accessToken: string): Promise<ProviderAccount[]> {
    const accounts = await this.data<{ results: TrueLayerAccount[] }>('/data/v1/accounts', accessToken);
    return Promise.all(
      accounts.results.map(async (account) => {
        const balance = await this.data<{ results: TrueLayerBalance[] }>(
          `/data/v1/accounts/${account.account_id}/balance`,
          accessToken,
        );
        return {
          providerAccountId: account.account_id,
          name: account.display_name,
          mask: lastFour(account.account_number?.number),
          type: mapType(account.account_type),
          balance: balance.results[0]?.current ?? 0,
          availableBalance: balance.results[0]?.available ?? null,
          routingMask: lastFour(account.account_number?.sort_code),
        };
      }),
    );
  }

  async fetchTransactions(credential: string, since: string): Promise<ProviderTransaction[]> {
    const accessToken = await this.accessToken(credential);
    const accounts = await this.data<{ results: TrueLayerAccount[] }>('/data/v1/accounts', accessToken);
    const to = new Date().toISOString().slice(0, 10);
    const perAccount = await Promise.all(
      accounts.results.map(async (account) => {
        const result = await this.data<{ results: TrueLayerTransaction[] }>(
          `/data/v1/accounts/${account.account_id}/transactions?from=${since}&to=${to}`,
          accessToken,
        );
        return result.results.map(
          (txn): ProviderTransaction => ({
            providerTransactionId: txn.transaction_id,
            providerAccountId: account.account_id,
            date: txn.timestamp.slice(0, 10),
            description: txn.description,
            category: normalizeCategory(txn.transaction_classification?.[0]),
            amount: txn.amount,
            status: 'posted',
          }),
        );
      }),
    );
    return perAccount.flat();
  }

  protected parseWebhookPayload(payload: Record<string, unknown>): WebhookEvent {
    const providerItemId = readString(payload.credentials_id);
    const type = readString(payload.type) ?? '';
    if (/consent|expired|revoked/i.test(type)) return { type: 'reconnect_required', providerItemId };
    if (/data|sync/i.test(type)) return { type: 'sync_available', providerItemId };
    return { type: 'ignored', providerItemId };
  }
}
