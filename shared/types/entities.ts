export const PROVIDER_IDS = ['plaid', 'mx', 'finicity', 'tink', 'truelayer', 'akoya'] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export const ACCOUNT_TYPES = [
  'checking',
  'savings',
  'credit_card',
  'loan',
  'investment',
  'retirement',
  'crypto',
  'wallet',
] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export type AccountStatus = 'synced' | 'needs_reconnect';

export interface Account {
  id: string;
  institutionId: string;
  institutionName: string;
  provider: ProviderId;
  name: string;
  mask: string | null;
  type: AccountType;
  balance: number;
  availableBalance: number | null;
  routingMask: string | null;
  status: AccountStatus;
  lastSyncedAt: string;
}

export type InstitutionStatus = 'connected' | 'needs_reconnect';

export interface Institution {
  id: string;
  name: string;
  provider: ProviderId;
  accountCount: number;
  lastSyncedAt: string;
  status: InstitutionStatus;
}

export type TransactionStatus = 'posted' | 'pending';

export interface Transaction {
  id: string;
  accountId: string;
  date: string;
  description: string;
  category: string;
  amount: number;
  status: TransactionStatus;
}

export interface BreakdownItem {
  id: string;
  label: string;
  amount: number;
  sharePct: number | null;
}

export interface TrendPoint {
  month: string;
  value: number;
}

export interface NetWorthSummary {
  netWorth: number;
  assets: number;
  liabilities: number;
  changePct: number;
  breakdown: BreakdownItem[];
  trend: TrendPoint[];
}

export interface SpendingCategory {
  category: string;
  amount: number;
}

export interface SpendingSummary {
  period: string;
  total: number;
  categories: SpendingCategory[];
}

/** Public user shape. Password hashes never leave the API. */
export interface User {
  id: string;
  email: string;
  displayName: string;
}
