import type { AccountType } from '../../../../shared/types/entities';
import type {
  ExchangeResult,
  LinkTokenResult,
  ProviderAccount,
  ProviderTransaction,
  WebhookEvent,
} from '../interfaces/IAggregationProvider';
import { BaseAggregationProvider, isRecord, normalizeCategory, readString } from './BaseAggregationProvider';

interface PlaidAccount {
  account_id: string;
  name: string;
  mask: string | null;
  type: string;
  subtype: string | null;
  balances: { current: number | null; available: number | null };
}

interface PlaidTransaction {
  transaction_id: string;
  account_id: string;
  date: string;
  name: string;
  amount: number;
  pending: boolean;
  personal_finance_category?: { primary?: string } | null;
}

interface PlaidSyncResponse {
  added: PlaidTransaction[];
  modified: PlaidTransaction[];
  next_cursor: string;
  has_more: boolean;
}

const RETIREMENT_SUBTYPES = new Set(['401k', '403b', '457b', 'ira', 'roth', 'roth 401k', 'pension', 'sep ira', 'simple ira']);
const MAX_SYNC_PAGES = 20;

function mapType(type: string, subtype: string | null): AccountType {
  const sub = subtype?.toLowerCase() ?? '';
  if (type === 'credit') return 'credit_card';
  if (type === 'loan') return 'loan';
  if (type === 'investment' || type === 'brokerage') {
    if (RETIREMENT_SUBTYPES.has(sub)) return 'retirement';
    return sub.includes('crypto') ? 'crypto' : 'investment';
  }
  if (type === 'depository') return sub === 'savings' || sub === 'money market' || sub === 'cd' ? 'savings' : 'checking';
  return 'wallet';
}

export class PlaidProvider extends BaseAggregationProvider {
  readonly id = 'plaid' as const;

  private post<T>(path: string, body: Record<string, unknown>): Promise<T> {
    const { clientId, clientSecret } = this.requireCredentials();
    return this.requestJson<T>(`${this.config.baseUrl}${path}`, {
      json: { client_id: clientId, secret: clientSecret, ...body },
    });
  }

  async createLinkToken(input: { userId: string }): Promise<LinkTokenResult> {
    const result = await this.post<{ link_token: string; expiration: string }>('/link/token/create', {
      client_name: 'Analytics Banking',
      user: { client_user_id: input.userId },
      products: ['transactions'],
      country_codes: ['US'],
      language: 'en',
    });
    return { linkToken: result.link_token, expiresAt: result.expiration };
  }

  async exchangePublicToken(publicToken: string): Promise<ExchangeResult> {
    const exchange = await this.post<{ access_token: string; item_id: string }>('/item/public_token/exchange', {
      public_token: publicToken,
    });
    return {
      credential: exchange.access_token,
      providerItemId: exchange.item_id,
      institutionName: await this.institutionName(exchange.access_token),
    };
  }

  async fetchAccounts(credential: string): Promise<ProviderAccount[]> {
    const result = await this.post<{ accounts: PlaidAccount[] }>('/accounts/balance/get', {
      access_token: credential,
    });
    return result.accounts.map((account) => {
      const type = mapType(account.type, account.subtype);
      const liability = type === 'credit_card' || type === 'loan';
      const current = account.balances.current ?? 0;
      return {
        providerAccountId: account.account_id,
        name: account.name,
        mask: account.mask,
        type,
        balance: liability ? -current : current,
        availableBalance: account.balances.available,
        routingMask: null,
      };
    });
  }

  async fetchTransactions(credential: string, since: string): Promise<ProviderTransaction[]> {
    const collected: PlaidTransaction[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < MAX_SYNC_PAGES; page += 1) {
      const result = await this.post<PlaidSyncResponse>('/transactions/sync', {
        access_token: credential,
        ...(cursor ? { cursor } : {}),
      });
      collected.push(...result.added, ...result.modified);
      cursor = result.next_cursor;
      if (!result.has_more) break;
    }
    return collected
      .filter((txn) => txn.date >= since)
      .map((txn) => ({
        providerTransactionId: txn.transaction_id,
        providerAccountId: txn.account_id,
        date: txn.date,
        description: txn.name,
        category: normalizeCategory(txn.personal_finance_category?.primary),
        // Plaid reports outflows as positive amounts.
        amount: -txn.amount,
        status: txn.pending ? 'pending' : 'posted',
      }));
  }

  protected parseWebhookPayload(payload: Record<string, unknown>): WebhookEvent {
    const providerItemId = readString(payload.item_id);
    const code = readString(payload.webhook_code);
    if (code === 'SYNC_UPDATES_AVAILABLE') return { type: 'sync_available', providerItemId };
    if (code === 'ERROR' || code === 'PENDING_EXPIRATION' || code === 'USER_PERMISSION_REVOKED') {
      return { type: 'reconnect_required', providerItemId };
    }
    return { type: 'ignored', providerItemId };
  }

  private async institutionName(accessToken: string): Promise<string> {
    try {
      const item = await this.post<{ item: { institution_id?: string | null } }>('/item/get', {
        access_token: accessToken,
      });
      const institutionId = item.item.institution_id;
      if (!institutionId) return 'Plaid institution';
      const institution = await this.post<unknown>('/institutions/get_by_id', {
        institution_id: institutionId,
        country_codes: ['US'],
      });
      const name = isRecord(institution) && isRecord(institution.institution) ? readString(institution.institution.name) : null;
      return name ?? 'Plaid institution';
    } catch {
      return 'Plaid institution';
    }
  }
}
