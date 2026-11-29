import type { ApiClient } from '@/api/types';
import type { Account, NetWorthSummary, User } from '@/types';

const user: User = { id: 'u1', email: 'test@example.com', displayName: 'Test User' };

const accounts: Account[] = [
  {
    id: 'a1',
    institutionId: 'i1',
    institutionName: 'Test Bank',
    provider: 'plaid',
    name: 'Everyday Checking',
    mask: '4821',
    type: 'checking',
    balance: 1000,
    availableBalance: 1000,
    routingMask: null,
    status: 'synced',
    lastSyncedAt: new Date().toISOString(),
  },
];

const netWorth: NetWorthSummary = {
  netWorth: 1234.5,
  assets: 1234.5,
  liabilities: 0,
  changePct: 1.2,
  breakdown: [{ id: 'cash', label: 'Cash', amount: 1234.5, sharePct: 100 }],
  trend: [],
};

const unused = <T>(): Promise<T> => Promise.reject(new Error('Not used by this test'));

export const fakeApi: ApiClient = {
  createLinkToken: () => unused(),
  exchangeLinkToken: () => unused(),
  listInstitutions: () => Promise.resolve([]),
  syncInstitution: () => unused(),
  deleteInstitution: () => unused(),
  listAccounts: () => Promise.resolve(accounts),
  getAccount: () => Promise.resolve(accounts[0]),
  listTransactions: () => Promise.resolve({ items: [], nextCursor: null }),
  getNetWorth: () => Promise.resolve(netWorth),
  getSpending: ({ period }) => Promise.resolve({ period, total: 0, categories: [] }),
  deleteMyData: () => unused(),
  getCurrentUser: () => Promise.resolve(user),
  login: () => unused(),
  logout: () => Promise.resolve(),
  createAccount: () => unused(),
  listProviders: () => Promise.resolve([]),
};
