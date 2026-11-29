import type { Account, AccountType, ProviderId } from '../types';

export const PROVIDER_NAMES: Record<ProviderId, string> = {
  plaid: 'Plaid',
  mx: 'MX',
  finicity: 'Finicity',
  tink: 'Tink',
  truelayer: 'TrueLayer',
  akoya: 'Akoya',
};

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  checking: 'Checking',
  savings: 'Savings',
  credit_card: 'Credit card',
  loan: 'Loan',
  investment: 'Investment',
  retirement: 'Retirement',
  crypto: 'Crypto',
  wallet: 'Wallet',
};

interface GroupDefinition {
  id: string;
  label: string;
  types: AccountType[];
}

const GROUPS: GroupDefinition[] = [
  { id: 'cash', label: 'Cash', types: ['checking', 'savings'] },
  { id: 'credit_loans', label: 'Credit and loans', types: ['credit_card', 'loan'] },
  { id: 'investments_retirement', label: 'Investments and retirement', types: ['investment', 'retirement'] },
  { id: 'crypto_wallets', label: 'Crypto and wallets', types: ['crypto', 'wallet'] },
];

export interface AccountGroup {
  id: string;
  label: string;
  accounts: Account[];
}

export function groupAccounts(accounts: Account[]): AccountGroup[] {
  return GROUPS.map((group) => ({
    id: group.id,
    label: group.label,
    accounts: accounts.filter((a) => group.types.includes(a.type)),
  })).filter((group) => group.accounts.length > 0);
}

export function accountLabel(account: Pick<Account, 'name' | 'mask'>): string {
  return account.mask ? `${account.name} \u2022\u2022${account.mask}` : account.name;
}

export const TRANSACTION_CATEGORIES: readonly string[] = [
  'Groceries',
  'Income',
  'Utilities',
  'Subscriptions',
  'Transport',
  'Dining',
  'Housing',
  'Shopping',
  'Transfer',
  'Interest',
  'Investments',
  'Crypto',
];
