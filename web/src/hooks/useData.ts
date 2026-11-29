import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '@/api';
import type { Account, Institution, NetWorthSummary, SpendingSummary, Transaction } from '@/types';
import { currentPeriod } from '@/lib/format';
import { useAsync, type AsyncState } from './useAsync';

export interface RecentActivityItem {
  transaction: Transaction;
  account: Account;
}

export interface DashboardData {
  accounts: Account[];
  netWorth: NetWorthSummary;
  recent: RecentActivityItem[];
}

const RECENT_LIMIT = 6;

export function useDashboard(): AsyncState<DashboardData> {
  return useAsync(async () => {
    const [accounts, netWorth] = await Promise.all([api.listAccounts(), api.getNetWorth()]);
    const pages = await Promise.all(accounts.map((account) => api.listTransactions(account.id)));
    const recent = pages
      .flatMap((page, index) => page.items.map((transaction) => ({ transaction, account: accounts[index] })))
      .sort((a, b) => b.transaction.date.localeCompare(a.transaction.date))
      .slice(0, RECENT_LIMIT);
    return { accounts, netWorth, recent };
  }, []);
}

export function useAccount(id: string): AsyncState<Account> {
  return useAsync(() => api.getAccount(id), [id]);
}

export interface NetWorthPageData {
  netWorth: NetWorthSummary;
  spending: SpendingSummary;
}

export function useNetWorthPage(): AsyncState<NetWorthPageData> {
  return useAsync(async () => {
    const [netWorth, spending] = await Promise.all([api.getNetWorth(), api.getSpending({ period: currentPeriod() })]);
    return { netWorth, spending };
  }, []);
}

export function useInstitutions(): AsyncState<Institution[]> {
  return useAsync(() => api.listInstitutions(), []);
}

export interface TransactionsState {
  items: Transaction[];
  loading: boolean;
  loadingMore: boolean;
  error: Error | null;
  hasMore: boolean;
  loaded: boolean;
  reload: () => void;
  loadMore: () => void;
}

export function useTransactions(accountId: string, category: string): TransactionsState {
  const first = useAsync(
    () => api.listTransactions(accountId, category ? { category } : {}),
    [accountId, category],
  );
  const [extra, setExtra] = useState<Transaction[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<Error | null>(null);

  useEffect(() => {
    setExtra([]);
    setMoreError(null);
    setCursor(first.data?.nextCursor ?? null);
  }, [first.data]);

  const loadMore = useCallback(() => {
    if (!cursor) return;
    setLoadingMore(true);
    setMoreError(null);
    api
      .listTransactions(accountId, category ? { cursor, category } : { cursor })
      .then((page) => {
        setExtra((previous) => [...previous, ...page.items]);
        setCursor(page.nextCursor);
      })
      .catch((err: unknown) => setMoreError(err instanceof Error ? err : new Error('Could not load more transactions.')))
      .finally(() => setLoadingMore(false));
  }, [accountId, category, cursor]);

  const items = useMemo(() => (first.data ? [...first.data.items, ...extra] : []), [first.data, extra]);

  return {
    items,
    loading: first.loading,
    loadingMore,
    error: first.error ?? moreError,
    hasMore: cursor !== null,
    loaded: first.data !== null,
    reload: first.reload,
    loadMore,
  };
}
