import {
  Body1,
  Button,
  Card,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Select,
  Spinner,
  Subtitle1,
  Text,
  Title3,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import {
  ArrowDownloadRegular,
  ArrowLeftRegular,
  ArrowSyncRegular,
  DeleteRegular,
  ReceiptRegular,
  SearchRegular,
} from '@fluentui/react-icons';
import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '@/api';
import { LinkButton } from '@/components/AppLink';
import { DataBoundary, EmptyState, ErrorState, SkeletonRows } from '@/components/DataBoundary';
import { Money } from '@/components/Money';
import { PageHeading } from '@/components/PageHeading';
import { StatusBadge } from '@/components/StatusBadge';
import { TransactionsTable } from '@/components/TransactionsTable';
import { useAccount, useTransactions } from '@/hooks/useData';
import { usePageTitle } from '@/hooks/usePageTitle';
import { ACCOUNT_TYPE_LABELS, PROVIDER_NAMES, TRANSACTION_CATEGORIES, accountLabel } from '@/lib/accounts';
import { formatRelativeTime } from '@/lib/format';
import type { Account, Transaction } from '@/types';

const useStyles = makeStyles({
  page: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalL },
  columns: {
    display: 'grid',
    gridTemplateColumns: 'minmax(260px, 1fr) minmax(0, 2fr)',
    columnGap: tokens.spacingHorizontalXL,
    rowGap: tokens.spacingVerticalXL,
    alignItems: 'start',
    '@media (max-width: 860px)': { gridTemplateColumns: '1fr' },
  },
  summary: { rowGap: tokens.spacingVerticalM },
  label: {
    color: tokens.colorNeutralForeground3,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    fontSize: tokens.fontSizeBase200,
    fontWeight: tokens.fontWeightSemibold,
  },
  balance: {
    display: 'block',
    fontSize: tokens.fontSizeHero800,
    lineHeight: tokens.lineHeightHero800,
    fontWeight: tokens.fontWeightBold,
  },
  details: { margin: 0, display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS },
  detailRow: { display: 'flex', justifyContent: 'space-between', columnGap: tokens.spacingHorizontalM },
  detailTerm: { color: tokens.colorNeutralForeground3 },
  detailValue: { margin: 0, textAlign: 'right' },
  right: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM, minWidth: 0 },
  filters: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: tokens.spacingHorizontalM,
    rowGap: tokens.spacingVerticalM,
    alignItems: 'flex-end',
  },
  grow: { flexGrow: 1, flexBasis: '220px' },
  actionBar: {
    display: 'flex',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    columnGap: tokens.spacingHorizontalS,
    rowGap: tokens.spacingVerticalS,
    paddingTop: tokens.spacingVerticalM,
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: tokens.colorNeutralStroke2,
  },
  danger: {
    color: tokens.colorPaletteRedForeground1,
    borderTopColor: tokens.colorPaletteRedForeground1,
    borderRightColor: tokens.colorPaletteRedForeground1,
    borderBottomColor: tokens.colorPaletteRedForeground1,
    borderLeftColor: tokens.colorPaletteRedForeground1,
  },
  more: { alignSelf: 'center' },
});

function toCsv(items: Transaction[]): string {
  const escape = (value: string): string => `"${value.replace(/"/g, '""')}"`;
  const rows = items.map((t) => [t.date, t.description, t.category, t.amount.toFixed(2), t.status].map(escape).join(','));
  return [['Date', 'Description', 'Category', 'Amount', 'Status'].map(escape).join(','), ...rows].join('\n');
}

function downloadCsv(account: Account, items: Transaction[]): void {
  const blob = new Blob([toCsv(items)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${account.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-transactions.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function AccountDetail() {
  const { id = '' } = useParams();
  const styles = useStyles();
  const navigate = useNavigate();
  const account = useAccount(id);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState<'sync' | 'disconnect' | null>(null);
  const [notice, setNotice] = useState<{ intent: 'success' | 'error'; text: string } | null>(null);
  const transactions = useTransactions(id, category);

  const title = account.data ? accountLabel(account.data) : 'Account details';
  usePageTitle(title);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return needle ? transactions.items.filter((t) => t.description.toLowerCase().includes(needle)) : transactions.items;
  }, [transactions.items, search]);

  const sync = async (target: Account) => {
    setBusy('sync');
    setNotice(null);
    try {
      await api.syncInstitution(target.institutionId);
      setNotice({ intent: 'success', text: `Sync requested for ${target.institutionName}. Balances update shortly.` });
      account.reload();
    } catch (err: unknown) {
      setNotice({ intent: 'error', text: err instanceof Error ? err.message : 'The sync could not be started.' });
    } finally {
      setBusy(null);
    }
  };

  const disconnect = async (target: Account) => {
    const confirmed = window.confirm(
      `Disconnect ${target.institutionName}? Every account linked through ${target.institutionName}, including ${target.name}, and its synced data will be deleted. This cannot be undone.`,
    );
    if (!confirmed) return;
    setBusy('disconnect');
    setNotice(null);
    try {
      await api.deleteInstitution(target.institutionId);
      navigate('/');
    } catch (err: unknown) {
      setNotice({ intent: 'error', text: err instanceof Error ? err.message : 'The institution could not be disconnected.' });
      setBusy(null);
    }
  };

  return (
    <div className={styles.page}>
      <div>
        <LinkButton to="/" appearance="transparent" icon={<ArrowLeftRegular />}>
          Back to Dashboard
        </LinkButton>
      </div>
      <PageHeading title={title} badge={account.data ? <StatusBadge status={account.data.status} /> : null} />

      <div role="status" aria-live="polite">
        {notice ? (
          <MessageBar intent={notice.intent}>
            <MessageBarBody>{notice.text}</MessageBarBody>
          </MessageBar>
        ) : null}
      </div>

      <DataBoundary
        state={account}
        loadingLabel="Loading account…"
        errorTitle="Couldn't load this account"
        skeleton={<SkeletonRows count={4} height={72} />}
        isEmpty={() => false}
        empty={null}
        notFound={
          <EmptyState
            icon={<ReceiptRegular />}
            title="Account not found"
            body="This account may have been disconnected. Return to the dashboard to see your linked accounts."
            action={
              <LinkButton to="/" appearance="primary" icon={<ArrowLeftRegular />}>
                Back to Dashboard
              </LinkButton>
            }
          />
        }
      >
        {(data) => (
          <>
            <div className={styles.columns}>
              <Card role="region" className={styles.summary} aria-labelledby="summary-heading">
                <Subtitle1 as="h2" id="summary-heading">
                  Account summary
                </Subtitle1>
                <div>
                  <Text className={styles.label}>Current balance</Text>
                  <Money value={data.balance} className={styles.balance} />
                </div>
                <dl className={styles.details}>
                  {data.availableBalance !== null ? (
                    <DetailRow term="Available">
                      <Money value={data.availableBalance} />
                    </DetailRow>
                  ) : null}
                  <DetailRow term="Institution">{data.institutionName}</DetailRow>
                  <DetailRow term="Provider">{PROVIDER_NAMES[data.provider]}</DetailRow>
                  <DetailRow term="Account type">{ACCOUNT_TYPE_LABELS[data.type]}</DetailRow>
                  {data.routingMask ? <DetailRow term="Routing">{`\u2022\u2022${data.routingMask}`}</DetailRow> : null}
                  <DetailRow term="Last synced">
                    {`${formatRelativeTime(data.lastSyncedAt)} via ${PROVIDER_NAMES[data.provider]}`}
                  </DetailRow>
                </dl>
              </Card>

              <section className={styles.right} aria-labelledby="transactions-heading">
                <Title3 as="h2" id="transactions-heading">
                  Transactions
                </Title3>

                <form className={styles.filters} role="search" aria-label="Filter transactions" onSubmit={(e) => e.preventDefault()}>
                  <Field label="Search transactions" className={styles.grow}>
                    <Input
                      type="search"
                      placeholder="Merchant or description"
                      contentBefore={<SearchRegular />}
                      value={search}
                      onChange={(_, d) => setSearch(d.value)}
                    />
                  </Field>
                  <Field label="Category">
                    <Select value={category} onChange={(_, d) => setCategory(d.value)}>
                      <option value="">All categories</option>
                      {TRANSACTION_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </form>

                {transactions.error ? (
                  <ErrorState
                    title="Couldn't load transactions"
                    message={transactions.error.message}
                    onRetry={transactions.reload}
                  />
                ) : !transactions.loaded ? (
                  <div aria-busy="true">
                    <p role="status" className="sr-only">
                      Loading transactions…
                    </p>
                    <SkeletonRows count={5} height={40} />
                  </div>
                ) : visible.length === 0 ? (
                  <EmptyState
                    icon={<ReceiptRegular />}
                    title={category || search ? 'No transactions match your filters' : 'No transactions yet'}
                    body={
                      category || search
                        ? 'Try a different search term or category.'
                        : 'Transactions appear here after the next sync.'
                    }
                    action={
                      category || search ? (
                        <Button
                          appearance="primary"
                          onClick={() => {
                            setCategory('');
                            setSearch('');
                          }}
                        >
                          Clear filters
                        </Button>
                      ) : (
                        <Button appearance="primary" icon={<ArrowSyncRegular />} onClick={() => void sync(data)}>
                          Sync now
                        </Button>
                      )
                    }
                  />
                ) : (
                  <>
                    <TransactionsTable
                      caption={`${data.name} transactions`}
                      rows={visible.map((transaction) => ({ transaction }))}
                      busy={transactions.loading}
                    />
                    {transactions.hasMore ? (
                      <Button
                        className={styles.more}
                        appearance="secondary"
                        disabled={transactions.loadingMore}
                        icon={transactions.loadingMore ? <Spinner size="tiny" /> : undefined}
                        onClick={transactions.loadMore}
                      >
                        {transactions.loadingMore ? 'Loading…' : 'Load more transactions'}
                      </Button>
                    ) : (
                      <Body1 className={styles.detailTerm}>
                        Showing all {visible.length} transactions.
                      </Body1>
                    )}
                  </>
                )}
              </section>
            </div>

            <div className={styles.actionBar}>
              <Button
                appearance="secondary"
                icon={<ArrowDownloadRegular />}
                disabled={transactions.items.length === 0}
                onClick={() => downloadCsv(data, transactions.items)}
              >
                Export CSV
              </Button>
              <Button
                appearance="primary"
                icon={busy === 'sync' ? <Spinner size="tiny" /> : <ArrowSyncRegular />}
                disabled={busy !== null}
                onClick={() => void sync(data)}
              >
                {busy === 'sync' ? 'Syncing…' : 'Sync now'}
              </Button>
              <Button
                appearance="outline"
                className={styles.danger}
                icon={<DeleteRegular />}
                disabled={busy !== null}
                onClick={() => void disconnect(data)}
              >
                Disconnect {data.institutionName}
              </Button>
            </div>
          </>
        )}
      </DataBoundary>
    </div>
  );
}

function DetailRow({ term, children }: { term: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <div className={styles.detailRow}>
      <dt className={styles.detailTerm}>{term}</dt>
      <dd className={styles.detailValue}>{children}</dd>
    </div>
  );
}
