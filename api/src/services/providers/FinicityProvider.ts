import type { AccountType } from '../../../../shared/types/entities';
import { BadRequestError, ProviderError } from '../../errors/errorTypes';
import type {
  ExchangeResult,
  LinkTokenResult,
  ProviderAccount,
  ProviderTransaction,
  WebhookEvent,
} from '../interfaces/IAggregationProvider';
import {
  BaseAggregationProvider,
  epochSecondsToDate,
  lastFour,
  linkExpiry,
  normalizeCategory,
  readString,
} from './BaseAggregationProvider';

interface FinicityAccount {
  id: string;
  name?: string;
  accountNickname?: string;
  number?: string;
  type: string;
  balance?: number;
  availableBalanceAmount?: number;
  realAccountNumberLast4?: string;
  accountNumberDisplay?: string;
  institutionId?: string;
}

interface FinicityTransaction {
  id: number | string;
  accountId: number | string;
  amount: number;
  description?: string;
  memo?: string;
  postedDate?: number;
  transactionDate?: number;
  status?: string;
  categorization?: { category?: string };
}

const TOKEN_HEADER = 'Finicity-App-Token';

function mapType(type: string): AccountType {
  const value = type.toLowerCase();
  if (value === 'savings' || value === 'moneymarket' || value === 'cd') return 'savings';
  if (value === 'creditcard' || value === 'lineofcredit') return 'credit_card';
  if (value === 'loan' || value === 'mortgage' || value === 'studentloan') return 'loan';
  if (/401|403|ira|roth|pension|retire/.test(value)) return 'retirement';
  if (value === 'investment' || value === 'brokerage') return 'investment';
  return value === 'checking' ? 'checking' : 'wallet';
}

/** The client passes `customerId:institutionLoginId` as the public token after Finicity Connect succeeds. */
function splitToken(token: string): { customerId: string; loginId: string } {
  const [customerId, loginId, ...rest] = token.split(':');
  if (!customerId || !loginId || rest.length > 0) {
    throw new BadRequestError("Finicity public token must be '<customerId>:<institutionLoginId>'");
  }
  return { customerId, loginId };
}

export class FinicityProvider extends BaseAggregationProvider {
  readonly id = 'finicity' as const;

  private async appToken(): Promise<string> {
    const { clientId, clientSecret } = this.requireCredentials();
    const result = await this.requestJson<{ token: string }>(`${this.config.baseUrl}/aggregation/v2/partners/authentication`, {
      headers: { 'Finicity-App-Key': this.requireValue(this.config.appKey) },
      json: { partnerId: clientId, partnerSecret: clientSecret },
    });
    return result.token;
  }

  private async request<T>(path: string, options: { json?: unknown } = {}): Promise<T> {
    const token = await this.appToken();
    return this.requestJson<T>(`${this.config.baseUrl}${path}`, {
      ...options,
      headers: { 'Finicity-App-Key': this.requireValue(this.config.appKey), [TOKEN_HEADER]: token },
    });
  }

  private async ensureCustomerId(userId: string): Promise<string> {
    try {
      const created = await this.request<{ id: string }>('/aggregation/v2/customers/active', {
        json: { username: userId },
      });
      return created.id;
    } catch (err) {
      if (!(err instanceof ProviderError)) throw err;
      const found = await this.request<{ customers: Array<{ id: string }> }>(
        `/aggregation/v1/customers?username=${encodeURIComponent(userId)}`,
      );
      if (!found.customers[0]) throw err;
      return found.customers[0].id;
    }
  }

  async createLinkToken(input: { userId: string }): Promise<LinkTokenResult> {
    const { clientId } = this.requireCredentials();
    const customerId = await this.ensureCustomerId(input.userId);
    const link = await this.request<{ link: string }>('/connect/v2/generate', {
      json: {
        partnerId: clientId,
        customerId,
        ...(this.config.redirectUri ? { redirectUri: this.config.redirectUri } : {}),
      },
    });
    return { linkToken: link.link, expiresAt: linkExpiry() };
  }

  async exchangePublicToken(publicToken: string): Promise<ExchangeResult> {
    const { loginId } = splitToken(publicToken);
    const accounts = await this.rawAccounts(publicToken);
    let institutionName = 'Finicity institution';
    const institutionId = accounts[0]?.institutionId;
    if (institutionId) {
      try {
        const institution = await this.request<{ institution: { name?: string } }>(
          `/institution/v2/institutions/${institutionId}`,
        );
        institutionName = institution.institution.name ?? institutionName;
      } catch {
        // Name lookup is cosmetic; keep the fallback.
      }
    }
    return { credential: publicToken, providerItemId: loginId, institutionName };
  }

  private async rawAccounts(credential: string): Promise<FinicityAccount[]> {
    const { customerId, loginId } = splitToken(credential);
    const result = await this.request<{ accounts: FinicityAccount[] }>(
      `/aggregation/v1/customers/${customerId}/institutionLogins/${loginId}/accounts`,
    );
    return result.accounts;
  }

  async fetchAccounts(credential: string): Promise<ProviderAccount[]> {
    return (await this.rawAccounts(credential)).map((account) => {
      const type = mapType(account.type);
      const liability = type === 'credit_card' || type === 'loan';
      const balance = account.balance ?? 0;
      return {
        providerAccountId: String(account.id),
        name: account.accountNickname ?? account.name ?? 'Account',
        mask: account.realAccountNumberLast4 ?? lastFour(account.number ?? account.accountNumberDisplay),
        type,
        balance: liability ? -Math.abs(balance) : balance,
        availableBalance: account.availableBalanceAmount ?? null,
        routingMask: null,
      };
    });
  }

  async fetchTransactions(credential: string, since: string): Promise<ProviderTransaction[]> {
    const { customerId } = splitToken(credential);
    const from = Math.floor(new Date(`${since}T00:00:00Z`).getTime() / 1000);
    const to = Math.floor(Date.now() / 1000);
    const result = await this.request<{ transactions: FinicityTransaction[] }>(
      `/aggregation/v3/customers/${customerId}/transactions?fromDate=${from}&toDate=${to}&limit=1000`,
    );
    return result.transactions.map((txn) => ({
      providerTransactionId: String(txn.id),
      providerAccountId: String(txn.accountId),
      date: epochSecondsToDate(txn.postedDate ?? txn.transactionDate ?? to),
      description: txn.description ?? txn.memo ?? 'Transaction',
      category: normalizeCategory(txn.categorization?.category),
      // Finicity amounts are already signed (debits negative).
      amount: txn.amount,
      status: txn.status === 'pending' ? 'pending' : 'posted',
    }));
  }

  protected parseWebhookPayload(payload: Record<string, unknown>): WebhookEvent {
    const providerItemId = readString(payload.institutionLoginId);
    const event = readString(payload.eventType);
    if (event === 'added' || event === 'refreshed') return { type: 'sync_available', providerItemId };
    if (event === 'failed' || event === 'expired') return { type: 'reconnect_required', providerItemId };
    return { type: 'ignored', providerItemId };
  }
}
