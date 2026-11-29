const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const usdCompact = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'always' });

const MINUS = '\u2212';

export type MoneyTone = 'negative' | 'positive' | 'neutral';

export interface MoneyParts {
  text: string;
  spokenText: string;
  tone: MoneyTone;
}

export function formatCurrency(value: number): string {
  return usd.format(value);
}

const usdWhole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export function formatWholeCurrency(value: number): string {
  return usdWhole.format(value);
}

export function formatCompactCurrency(value: number): string {
  return usdCompact.format(value);
}

// Negative values carry a real minus sign and a spoken prefix; positives carry "+" only when signed.
export function getMoneyParts(value: number, signed: boolean): MoneyParts {
  const magnitude = usd.format(Math.abs(value));
  if (value < 0) return { text: `${MINUS}${magnitude}`, spokenText: `negative ${magnitude}`, tone: 'negative' };
  if (value > 0 && signed) return { text: `+${magnitude}`, spokenText: `positive ${magnitude}`, tone: 'positive' };
  return { text: magnitude, spokenText: magnitude, tone: 'neutral' };
}

export function formatPercent(value: number, signed = false): string {
  const magnitude = `${Math.abs(value).toFixed(1)}%`;
  if (value < 0) return `${MINUS}${magnitude}`;
  return signed && value > 0 ? `+${magnitude}` : magnitude;
}

export function formatShortDate(isoDate: string): string {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

export function formatMonth(yearMonth: string, style: 'short' | 'long' = 'short', withYear = false): string {
  return new Intl.DateTimeFormat('en-US', {
    month: style,
    year: withYear ? 'numeric' : undefined,
    timeZone: 'UTC',
  }).format(new Date(`${yearMonth}-01T00:00:00Z`));
}

export function formatRelativeTime(iso: string, now: number = Date.now()): string {
  const minutes = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return relative.format(-minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (hours < 24) return relative.format(-hours, 'hour');
  return relative.format(-Math.round(hours / 24), 'day');
}

export function currentPeriod(date: Date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}
