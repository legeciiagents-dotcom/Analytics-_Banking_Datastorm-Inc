import type { AccountType, BreakdownItem, NetWorthSummary, SpendingSummary } from '../../../../shared/types/entities';
import type { ICacheService } from '../interfaces/ICacheService';
import type { AccountBalance } from '../repositories/AnalyticsRepository';
import type { Repositories } from '../repositories';

const CACHE_TTL_SECONDS = 300;
const TREND_MONTHS = 6;

const GROUP_OF_TYPE: Record<AccountType, { id: string; label: string }> = {
  checking: { id: 'cash', label: 'Cash' },
  savings: { id: 'cash', label: 'Cash' },
  credit_card: { id: 'liabilities', label: 'Liabilities' },
  loan: { id: 'liabilities', label: 'Liabilities' },
  investment: { id: 'investments', label: 'Investments' },
  retirement: { id: 'retirement', label: 'Retirement' },
  crypto: { id: 'crypto_wallets', label: 'Crypto and wallets' },
  wallet: { id: 'crypto_wallets', label: 'Crypto and wallets' },
};

const round2 = (value: number): number => Math.round(value * 100) / 100;
const today = (): string => new Date().toISOString().slice(0, 10);
const monthStart = (date: Date): string => `${date.toISOString().slice(0, 7)}-01`;

export interface BalanceTotals {
  netWorth: number;
  assets: number;
  /** Negative number (sum of negative balances). */
  liabilities: number;
  breakdown: BreakdownItem[];
}

export function summarizeBalances(balances: readonly AccountBalance[]): BalanceTotals {
  const assets = balances.filter((a) => a.balance > 0).reduce((sum, a) => sum + a.balance, 0);
  const liabilities = balances.filter((a) => a.balance < 0).reduce((sum, a) => sum + a.balance, 0);

  const groups = new Map<string, BreakdownItem>();
  for (const { type, balance } of balances) {
    const group = GROUP_OF_TYPE[type];
    const entry = groups.get(group.id) ?? { id: group.id, label: group.label, amount: 0, sharePct: null };
    entry.amount += balance;
    groups.set(group.id, entry);
  }
  const breakdown = [...groups.values()].map((item) => ({
    ...item,
    amount: round2(item.amount),
    sharePct: item.amount > 0 && assets > 0 ? Math.round((item.amount / assets) * 1000) / 10 : null,
  }));

  return { netWorth: round2(assets + liabilities), assets: round2(assets), liabilities: round2(liabilities), breakdown };
}

const netWorthKey = (userId: string): string => `analytics:${userId}:networth`;
const spendingKey = (userId: string, period: string): string => `analytics:${userId}:spending:${period}`;

export function invalidateAnalyticsCache(cache: ICacheService, userId: string): Promise<void> {
  return cache.clear(`analytics:${userId}:*`);
}

/** Stores today's totals so the trend and month-over-month change have history. */
export async function recordSnapshot(repositories: Repositories, userId: string): Promise<void> {
  const totals = summarizeBalances(await repositories.analytics.balancesForUser(userId));
  await repositories.analytics.upsertSnapshot(userId, today(), totals);
}

export async function getNetWorth(
  repositories: Repositories,
  cache: ICacheService,
  userId: string,
): Promise<NetWorthSummary> {
  const cached = await cache.get<NetWorthSummary>(netWorthKey(userId));
  if (cached) return cached;

  const now = new Date();
  const totals = summarizeBalances(await repositories.analytics.balancesForUser(userId));
  const trendStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (TREND_MONTHS - 1), 1));
  const [history, previous] = await Promise.all([
    repositories.analytics.listMonthlyTrend(userId, monthStart(trendStart)),
    repositories.analytics.netWorthBefore(userId, monthStart(now)),
  ]);

  const currentMonth = now.toISOString().slice(0, 7);
  const trend = history.filter((point) => point.month !== currentMonth);
  if (totals.breakdown.length > 0) trend.push({ month: currentMonth, value: totals.netWorth });

  const changePct = previous !== null && previous !== 0 ? Math.round(((totals.netWorth - previous) / Math.abs(previous)) * 1000) / 10 : 0;
  const summary: NetWorthSummary = {
    netWorth: totals.netWorth,
    assets: totals.assets,
    liabilities: totals.liabilities,
    changePct,
    breakdown: totals.breakdown,
    trend,
  };
  await cache.set(netWorthKey(userId), summary, CACHE_TTL_SECONDS);
  return summary;
}

export async function getSpending(
  repositories: Repositories,
  cache: ICacheService,
  userId: string,
  period: string = new Date().toISOString().slice(0, 7),
): Promise<SpendingSummary> {
  const cached = await cache.get<SpendingSummary>(spendingKey(userId, period));
  if (cached) return cached;

  const rows = await repositories.analytics.spendingByCategory(userId, `${period}-01`);
  const categories = rows.map((row) => ({ category: row.category, amount: round2(row.amount) }));
  const summary: SpendingSummary = {
    period,
    total: round2(categories.reduce((sum, row) => sum + row.amount, 0)),
    categories,
  };
  await cache.set(spendingKey(userId, period), summary, CACHE_TTL_SECONDS);
  return summary;
}
