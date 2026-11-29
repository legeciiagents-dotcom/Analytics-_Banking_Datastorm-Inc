import { Body1, Subtitle1, Title3, makeStyles, tokens } from '@fluentui/react-components';
import {
  AddRegular,
  ArrowDownRegular,
  ArrowUpRegular,
  BuildingBankRegular,
  DataTrendingRegular,
  FolderOpenRegular,
  LinkRegular,
  ReceiptRegular,
} from '@fluentui/react-icons';
import { Fragment } from 'react';
import { AccountRow } from '@/components/AccountRow';
import { AppLink, LinkButton } from '@/components/AppLink';
import { DataBoundary, EmptyState, SkeletonCards, SkeletonRows } from '@/components/DataBoundary';
import { HeroAction, HeroCard } from '@/components/HeroCard';
import { KpiCard } from '@/components/KpiCard';
import { Money } from '@/components/Money';
import { PageHeading } from '@/components/PageHeading';
import { TransactionsTable } from '@/components/TransactionsTable';
import { useDashboard, type DashboardData } from '@/hooks/useData';
import { usePageTitle } from '@/hooks/usePageTitle';
import { accountLabel, groupAccounts } from '@/lib/accounts';
import { formatPercent } from '@/lib/format';

const useStyles = makeStyles({
  page: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXL },
  kpis: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    columnGap: tokens.spacingHorizontalM,
    rowGap: tokens.spacingVerticalM,
  },
  section: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM },
  sectionHeader: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalM },
  hint: { color: tokens.colorNeutralForeground3 },
  groupTitle: { marginTop: tokens.spacingVerticalS },
  list: { listStyleType: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM },
});

function heroSubtitle(data: DashboardData | null): string {
  if (!data || data.accounts.length === 0) {
    return 'Link a bank, card, brokerage or wallet to see every balance, your net worth and where your money goes in one place.';
  }
  const direction = data.netWorth.changePct >= 0 ? 'up' : 'down';
  const institutions = new Set(data.accounts.map((a) => a.institutionId)).size;
  return `Net worth is ${direction} ${formatPercent(Math.abs(data.netWorth.changePct))} this month across ${data.accounts.length} accounts at ${institutions} institutions. Review what changed or link another institution.`;
}

export function Dashboard() {
  usePageTitle('Dashboard');
  const styles = useStyles();
  const state = useDashboard();

  return (
    <div className={styles.page}>
      <PageHeading title="Dashboard" />

      <HeroCard
        eyebrow="Financial overview"
        headline="Every account, one calm view"
        subtitle={heroSubtitle(state.data)}
      >
        <HeroAction to="/connections" variant="primary" icon={<AddRegular />}>
          Connect an institution
        </HeroAction>
        <HeroAction to="/net-worth" variant="secondary" icon={<DataTrendingRegular />}>
          View net worth
        </HeroAction>
      </HeroCard>

      <DataBoundary
        state={state}
        loadingLabel="Loading your accounts…"
        errorTitle="Couldn't load your dashboard"
        skeleton={
          <div className={styles.page}>
            <SkeletonCards count={4} />
            <SkeletonRows count={5} />
          </div>
        }
        isEmpty={(data) => data.accounts.length === 0}
        empty={
          <EmptyState
            icon={<FolderOpenRegular />}
            title="No accounts linked yet"
            body="Connect an institution through one of six providers and your balances and transactions appear here."
            action={
              <LinkButton to="/connections" appearance="primary" icon={<AddRegular />}>
                Connect your first institution
              </LinkButton>
            }
          />
        }
      >
        {(data) => {
          const needsReconnect = data.accounts.filter((a) => a.status === 'needs_reconnect').length;
          const synced = data.accounts.length - needsReconnect;
          const institutions = new Set(data.accounts.map((a) => a.institutionId)).size;
          const change = data.netWorth.changePct;

          return (
            <>
              <div className={styles.kpis}>
                <KpiCard
                  label="Net worth"
                  icon={<DataTrendingRegular />}
                  value={<Money value={data.netWorth.netWorth} />}
                  caption={
                    <>
                      {change >= 0 ? <ArrowUpRegular aria-hidden="true" /> : <ArrowDownRegular aria-hidden="true" />}
                      {formatPercent(change, true)} this month
                    </>
                  }
                />
                <KpiCard label="Total assets" icon={<BuildingBankRegular />} value={<Money value={data.netWorth.assets} />} />
                <KpiCard
                  label="Total liabilities"
                  icon={<ReceiptRegular />}
                  value={<Money value={data.netWorth.liabilities} />}
                />
                <KpiCard
                  label="Accounts linked"
                  icon={<LinkRegular />}
                  value={data.accounts.length}
                  caption={`${synced} synced \u00B7 ${needsReconnect} needs reconnect`}
                />
              </div>

              <section className={styles.section} aria-labelledby="accounts-heading">
                <div className={styles.sectionHeader}>
                  <Subtitle1 as="h2" id="accounts-heading">
                    Your accounts
                  </Subtitle1>
                  <Body1 className={styles.hint}>
                    {data.accounts.length} accounts {'\u00B7'} {institutions} institutions
                  </Body1>
                </div>
                {groupAccounts(data.accounts).map((group) => (
                  <Fragment key={group.id}>
                    <Title3 as="h3" className={styles.groupTitle}>
                      {group.label}
                    </Title3>
                    <ul className={styles.list}>
                      {group.accounts.map((account) => (
                        <li key={account.id}>
                          <AccountRow account={account} />
                        </li>
                      ))}
                    </ul>
                  </Fragment>
                ))}
              </section>

              <section className={styles.section} aria-labelledby="recent-heading">
                <div className={styles.sectionHeader}>
                  <Subtitle1 as="h2" id="recent-heading">
                    Recent activity
                  </Subtitle1>
                  <Body1 className={styles.hint}>Latest transactions across all accounts</Body1>
                </div>
                {data.recent.length === 0 ? (
                  <Body1>No recent transactions yet.</Body1>
                ) : (
                  <TransactionsTable
                    caption="Recent activity across accounts"
                    showAccount
                    rows={data.recent.map(({ transaction, account }) => ({
                      transaction,
                      accountLabel: accountLabel(account),
                    }))}
                  />
                )}
                <Body1>
                  <AppLink to="/connections">Manage connections</AppLink>
                </Body1>
              </section>
            </>
          );
        }}
      </DataBoundary>
    </div>
  );
}
