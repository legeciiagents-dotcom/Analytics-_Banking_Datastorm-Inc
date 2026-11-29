import type { AccountType } from '../../../../shared/types/entities';
import { BadRequestError } from '../../errors/errorTypes';
import type {
  ExchangeResult,
  LinkTokenResult,
  ProviderAccount,
  ProviderTransaction,
  WebhookEvent,
} from '../interfaces/IAggregationProvider';
import {
  BaseAggregationProvider,
  isRecord,
  lastFour,
  linkExpiry,
  normalizeCategory,
  readString,
} from './BaseAggregationProvider';

type Fdx = Record<string, unknown>;

interface AkoyaCredential {
  refreshToken: string;
  connector: string;
}

const ACCOUNT_KEYS = ['depositAccount', 'loanAccount', 'investmentAccount', 'locAccount'] as const;
const TRANSACTION_KEYS = ['depositTransaction', 'loanTransaction', 'investmentTransaction', 'locTransaction'] as const;

/** Akoya wraps each FDX account/transaction in a single type-named key. */
function unwrap(entry: Fdx, keys: readonly string[]): { kind: string; body: Fdx } | null {
  for (const key of keys) {
    const body = entry[key];
    if (isRecord(body)) return { kind: key, body };
  }
  return null;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function mapType(kind: string, accountType: string | null): AccountType {
  if (kind === 'locAccount') return 'credit_card';
  if (kind === 'loanAccount') return 'loan';
  const type = (accountType ?? '').toUpperCase();
  if (kind === 'investmentAccount') return /401|403|IRA|ROTH|PENSION|RETIRE/.test(type) ? 'retirement' : 'investment';
  return /SAVINGS|MONEYMARKET|CD/.test(type) ? 'savings' : 'checking';
}

function parseCredential(credential: string): AkoyaCredential {
  const parsed: unknown = JSON.parse(credential);
  if (!isRecord(parsed) || !readString(parsed.refreshToken) || !readString(parsed.connector)) {
    throw new BadRequestError('Stored Akoya credential is malformed');
  }
  return { refreshToken: String(parsed.refreshToken), connector: String(parsed.connector) };
}

export class AkoyaProvider extends BaseAggregationProvider {
  readonly id = 'akoya' as const;

  private get authBase(): string {
    return this.requireValue(this.config.authBaseUrl);
  }

  private tokenRequest(form: Record<string, string>): Promise<{ access_token: string; refresh_token: string }> {
    return this.requestJson(`${this.authBase}/token`, {
      headers: { Authorization: this.basicAuth() },
      form,
    });
  }

  private data<T>(path: string, accessToken: string): Promise<T> {
    return this.requestJson<T>(`${this.config.baseUrl}${path}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  }

  private async accessToken(credential: AkoyaCredential): Promise<string> {
    const token = await this.tokenRequest({ grant_type: 'refresh_token', refresh_token: credential.refreshToken });
    return token.access_token;
  }

  async createLinkToken(input: { userId: string; institutionId?: string }): Promise<LinkTokenResult> {
    const { clientId } = this.requireCredentials();
    if (!input.institutionId) throw new BadRequestError('institutionId (Akoya connector) is required');
    const params = new URLSearchParams({
      connector: input.institutionId,
      client_id: clientId,
      redirect_uri: this.requireValue(this.config.redirectUri),
      response_type: 'code',
      scope: 'openid offline_access',
      state: input.userId,
    });
    return { linkToken: `${this.authBase}/auth?${params.toString()}`, expiresAt: linkExpiry() };
  }

  /** `publicToken` is `<connector>:<authorizationCode>`. */
  async exchangePublicToken(publicToken: string): Promise<ExchangeResult> {
    const separator = publicToken.indexOf(':');
    const connector = separator > 0 ? publicToken.slice(0, separator) : '';
    const code = separator > 0 ? publicToken.slice(separator + 1) : '';
    if (!connector || !code) throw new BadRequestError("Akoya public token must be '<connector>:<code>'");
    const token = await this.tokenRequest({
      grant_type: 'authorization_code',
      code,
      redirect_uri: this.requireValue(this.config.redirectUri),
    });
    const credential: AkoyaCredential = { refreshToken: token.refresh_token, connector };
    return {
      credential: JSON.stringify(credential),
      providerItemId: connector,
      institutionName: connector.charAt(0).toUpperCase() + connector.slice(1),
    };
  }

  async fetchAccounts(credential: string): Promise<ProviderAccount[]> {
    const parsed = parseCredential(credential);
    const result = await this.data<{ accounts: Fdx[] }>(
      `/accounts-info/v2/${parsed.connector}`,
      await this.accessToken(parsed),
    );
    const accounts: ProviderAccount[] = [];
    for (const entry of result.accounts) {
      const unwrapped = unwrap(entry, ACCOUNT_KEYS);
      const accountId = unwrapped ? readString(unwrapped.body.accountId) : null;
      if (!unwrapped || !accountId) continue;
      const type = mapType(unwrapped.kind, readString(unwrapped.body.accountType));
      const liability = type === 'credit_card' || type === 'loan';
      const current = num(unwrapped.body.currentBalance) ?? num(unwrapped.body.principalBalance) ?? 0;
      accounts.push({
        providerAccountId: accountId,
        name: readString(unwrapped.body.nickname) ?? readString(unwrapped.body.description) ?? 'Account',
        mask: lastFour(readString(unwrapped.body.accountNumberDisplay)),
        type,
        balance: liability ? -Math.abs(current) : current,
        availableBalance: num(unwrapped.body.availableBalance),
        routingMask: null,
      });
    }
    return accounts;
  }

  async fetchTransactions(credential: string, since: string): Promise<ProviderTransaction[]> {
    const parsed = parseCredential(credential);
    const accessToken = await this.accessToken(parsed);
    const accounts = await this.fetchAccountIds(parsed, accessToken);
    const end = new Date().toISOString().slice(0, 10);
    const perAccount = await Promise.all(
      accounts.map(async (accountId) => {
        const result = await this.data<{ transactions: Fdx[] }>(
          `/transactions/v2/${parsed.connector}/${accountId}?startTime=${since}&endTime=${end}`,
          accessToken,
        );
        const items: ProviderTransaction[] = [];
        for (const entry of result.transactions) {
          const unwrapped = unwrap(entry, TRANSACTION_KEYS);
          const id = unwrapped ? readString(unwrapped.body.transactionId) : null;
          const amount = unwrapped ? num(unwrapped.body.amount) : null;
          if (!unwrapped || !id || amount === null) continue;
          const posted = readString(unwrapped.body.postedTimestamp) ?? readString(unwrapped.body.transactionTimestamp);
          items.push({
            providerTransactionId: id,
            providerAccountId: accountId,
            date: (posted ?? end).slice(0, 10),
            description: readString(unwrapped.body.description) ?? 'Transaction',
            category: normalizeCategory(readString(unwrapped.body.category)),
            amount: unwrapped.body.debitCreditMemo === 'DEBIT' ? -Math.abs(amount) : Math.abs(amount),
            status: unwrapped.body.status === 'PENDING' ? 'pending' : 'posted',
          });
        }
        return items;
      }),
    );
    return perAccount.flat();
  }

  private async fetchAccountIds(credential: AkoyaCredential, accessToken: string): Promise<string[]> {
    const result = await this.data<{ accounts: Fdx[] }>(`/accounts-info/v2/${credential.connector}`, accessToken);
    return result.accounts.flatMap((entry) => {
      const unwrapped = unwrap(entry, ACCOUNT_KEYS);
      const id = unwrapped ? readString(unwrapped.body.accountId) : null;
      return id ? [id] : [];
    });
  }

  protected parseWebhookPayload(payload: Record<string, unknown>): WebhookEvent {
    const providerItemId = readString(payload.connectorId) ?? readString(payload.connector);
    const type = readString(payload.eventType) ?? '';
    if (/revoked|expired|consent/i.test(type)) return { type: 'reconnect_required', providerItemId };
    if (/data|update|refresh/i.test(type)) return { type: 'sync_available', providerItemId };
    return { type: 'ignored', providerItemId };
  }
}
