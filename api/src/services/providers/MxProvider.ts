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

interface MxAccount {
  guid: string;
  name: string;
  type: string;
  subtype?: string | null;
  account_number?: string | null;
  routing_number?: string | null;
  balance: number | null;
  available_balance?: number | null;
}

interface MxTransaction {
  guid: string;
  account_guid: string;
  date: string;
  description: string;
  amount: number;
  type: 'DEBIT' | 'CREDIT';
  category?: string | null;
  status: string;
}

const MX_ACCEPT = 'application/vnd.mx.api.v1+json';
const DISCONNECTED_STATUSES = new Set(['DISCONNECTED', 'DENIED', 'EXPIRED', 'IMPEDED', 'CHALLENGED', 'REJECTED']);

function mapType(type: string, subtype?: string | null): AccountType {
  switch (type) {
    case 'SAVINGS':
    case 'MONEY_MARKET':
      return 'savings';
    case 'CREDIT_CARD':
    case 'LINE_OF_CREDIT':
      return 'credit_card';
    case 'LOAN':
    case 'MORTGAGE':
      return 'loan';
    case 'INVESTMENT':
      return subtype && /401|ira|retire|pension/i.test(subtype) ? 'retirement' : 'investment';
    case 'CHECKING':
      return 'checking';
    default:
      return 'wallet';
  }
}

/** The client passes `userGuid:memberGuid` as the public token once the MX Connect widget finishes. */
function splitToken(token: string): { userGuid: string; memberGuid: string } {
  const [userGuid, memberGuid, ...rest] = token.split(':');
  if (!userGuid || !memberGuid || rest.length > 0) {
    throw new BadRequestError("MX public token must be '<userGuid>:<memberGuid>'");
  }
  return { userGuid, memberGuid };
}

export class MxProvider extends BaseAggregationProvider {
  readonly id = 'mx' as const;

  private request<T>(path: string, options: { method?: 'GET' | 'POST'; json?: unknown } = {}): Promise<T> {
    return this.requestJson<T>(`${this.config.baseUrl}${path}`, {
      ...options,
      headers: { Authorization: this.basicAuth(), Accept: MX_ACCEPT },
    });
  }

  private async ensureUserGuid(userId: string): Promise<string> {
    const existing = await this.request<{ users: Array<{ guid: string }> }>(`/users?id=${encodeURIComponent(userId)}`);
    if (existing.users[0]) return existing.users[0].guid;
    const created = await this.request<{ user: { guid: string } }>('/users', { json: { user: { id: userId } } });
    return created.user.guid;
  }

  async createLinkToken(input: { userId: string }): Promise<LinkTokenResult> {
    const userGuid = await this.ensureUserGuid(input.userId);
    const widget = await this.request<{ widget_url: { url: string } }>(`/users/${userGuid}/widget_urls`, {
      json: { widget_url: { widget_type: 'connect_widget' } },
    });
    return { linkToken: widget.widget_url.url, expiresAt: linkExpiry() };
  }

  async exchangePublicToken(publicToken: string): Promise<ExchangeResult> {
    const { userGuid, memberGuid } = splitToken(publicToken);
    const member = await this.request<{ member: { guid: string; name?: string | null } }>(
      `/users/${userGuid}/members/${memberGuid}`,
    );
    return {
      credential: publicToken,
      providerItemId: member.member.guid,
      institutionName: member.member.name ?? 'MX institution',
    };
  }

  async fetchAccounts(credential: string): Promise<ProviderAccount[]> {
    const { userGuid, memberGuid } = splitToken(credential);
    const result = await this.request<{ accounts: MxAccount[] }>(
      `/users/${userGuid}/members/${memberGuid}/accounts?records_per_page=100`,
    );
    return result.accounts.map((account) => {
      const type = mapType(account.type, account.subtype);
      const liability = type === 'credit_card' || type === 'loan';
      const balance = account.balance ?? 0;
      return {
        providerAccountId: account.guid,
        name: account.name,
        mask: lastFour(account.account_number),
        type,
        balance: liability ? -Math.abs(balance) : balance,
        availableBalance: account.available_balance ?? null,
        routingMask: lastFour(account.routing_number),
      };
    });
  }

  async fetchTransactions(credential: string, since: string): Promise<ProviderTransaction[]> {
    const { userGuid, memberGuid } = splitToken(credential);
    const transactions: ProviderTransaction[] = [];
    for (let page = 1; page <= 20; page += 1) {
      const result = await this.request<{
        transactions: MxTransaction[];
        pagination: { current_page: number; total_pages: number };
      }>(`/users/${userGuid}/members/${memberGuid}/transactions?from_date=${since}&records_per_page=100&page=${page}`);
      for (const txn of result.transactions) {
        transactions.push({
          providerTransactionId: txn.guid,
          providerAccountId: txn.account_guid,
          date: txn.date,
          description: txn.description,
          category: normalizeCategory(txn.category),
          amount: txn.type === 'DEBIT' ? -Math.abs(txn.amount) : Math.abs(txn.amount),
          status: txn.status === 'PENDING' ? 'pending' : 'posted',
        });
      }
      if (result.pagination.current_page >= result.pagination.total_pages) break;
    }
    return transactions;
  }

  protected parseWebhookPayload(payload: Record<string, unknown>): WebhookEvent {
    const providerItemId = readString(payload.member_guid);
    if (!providerItemId) return { type: 'ignored', providerItemId };
    const status = readString(payload.connection_status);
    if (status && DISCONNECTED_STATUSES.has(status)) return { type: 'reconnect_required', providerItemId };
    return { type: 'sync_available', providerItemId };
  }
}
