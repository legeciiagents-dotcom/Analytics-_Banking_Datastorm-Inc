import type {
  Account,
  CreateAccountInput,
  Credentials,
  Institution,
  NetWorthSummary,
  Provider,
  ProviderId,
  Session,
  SpendingSummary,
  TransactionPage,
  User,
} from '../types';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export interface LinkTokenRequest {
  provider: ProviderId;
  institutionId?: string;
}

export interface LinkToken {
  linkToken: string;
  expiresAt: string;
}

export interface ExchangeLinkRequest {
  provider: ProviderId;
  publicToken: string;
}

export interface SyncResult {
  status: 'accepted';
}

export interface TransactionQuery {
  cursor?: string;
  from?: string;
  to?: string;
  category?: string;
}

export interface SpendingQuery {
  period: string;
}

export interface ApiClient {
  createLinkToken(request: LinkTokenRequest): Promise<LinkToken>;
  exchangeLinkToken(request: ExchangeLinkRequest): Promise<Institution>;
  listInstitutions(): Promise<Institution[]>;
  syncInstitution(id: string): Promise<SyncResult>;
  deleteInstitution(id: string): Promise<void>;
  listAccounts(): Promise<Account[]>;
  getAccount(id: string): Promise<Account>;
  listTransactions(accountId: string, query?: TransactionQuery): Promise<TransactionPage>;
  getNetWorth(): Promise<NetWorthSummary>;
  getSpending(query: SpendingQuery): Promise<SpendingSummary>;
  deleteMyData(): Promise<void>;
  getCurrentUser(): Promise<User | null>;
  login(credentials: Credentials): Promise<Session>;
  logout(): Promise<void>;
  createAccount(input: CreateAccountInput): Promise<User>;
  listProviders(): Promise<Provider[]>;
}
