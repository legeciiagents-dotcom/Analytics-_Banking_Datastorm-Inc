import {
  Body1,
  Card,
  ProgressBar,
  Subtitle1,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Text,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import {
  AddRegular,
  ArrowDownRegular,
  ArrowUpRegular,
  BuildingBankRegular,
  ChartMultipleRegular,
  DataBarVerticalRegular,
  DataTrendingRegular,
  ReceiptRegular,
  TableSimpleRegular,
} from '@fluentui/react-icons';
import { LinkButton } from '@/components/AppLink';
import { DataBoundary, EmptyState, SkeletonCards, SkeletonRows } from '@/components/DataBoundary';
import { KpiCard } from '@/components/KpiCard';
import { Money } from '@/components/Money';
import { PageHeading } from '@/components/PageHeading';
import { TrendChart } from '@/components/TrendChart';
import { useNetWorthPage } from '@/hooks/useData';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatMonth, formatPercent } from '@/lib/format';

const useStyles = makeStyles({
  page: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXL },
  kpis: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    columnGap: tokens.spacingHorizontalM,
    rowGap: tokens.spacingVerticalM,
  },
  section: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM },
  sectionTitle: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS },
  hint: { color: tokens.colorNeutralForeground3 },
  tableWrap: {
    overflowX: 'auto',
    backgroundColor: tokens.colorNeutralBackground1,
    borderTopWidth: '1px',
    borderRightWidth: '1px',
    borderBottomWidth: '1px',
    borderLeftWidth: '1px',
    borderTopStyle: 'solid',
    borderRightStyle: 'solid',
    borderBottomStyle: 'solid',
    borderLeftStyle: 'solid',
    borderTopColor: tokens.colorNeutralStroke2,
    borderRightColor: tokens.colorNeutralStroke2,
    borderBottomColor: tokens.colorNeutralStroke2,
    borderLeftColor: tokens.colorNeutralStroke2,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow2,
  },
  right: { justifyContent: 'flex-end', textAlign: 'right' },
  share: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', columnGap: tokens.spacingHorizontalS },
  bar: { width: '96px' },
  spendGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
    columnGap: tokens.spacingHorizontalM,
    rowGap: tokens.spacingVerticalM,
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
  spendCard: { rowGap: tokens.spacingVerticalS, height: '100%' },
  spendAmount: { fontSize: tokens.fontSizeBase500, fontWeight: tokens.fontWeightBold },
});

export function NetWorth() {
  usePageTitle('Net Worth');
  const styles = useStyles();
  const state = useNetWorthPage();

  return (
    <div className={styles.page}>
      <PageHeading title="Net worth" />
      <DataBoundary
        state={state}
        loadingLabel="Loading net worth…"
        errorTitle="Couldn't load net worth"
        skeleton={
          <div className={styles.page}>
            <SkeletonCards count={3} />
            <SkeletonRows count={1} height={128} />
            <SkeletonRows count={4} height={40} />
          </div>
        }
        isEmpty={(data) => data.netWorth.breakdown.length === 0}
        empty={
          <EmptyState
            icon={<ChartMultipleRegular />}
            title="No net worth to show yet"
            body="Link an institution and your assets, liabilities and spending are calculated automatically."
            action={
              <LinkButton to="/connections" appearance="primary" icon={<AddRegular />}>
                Connect an institution
              </LinkButton>
            }
          />
        }
      >
        {({ netWorth, spending }) => {
          const change = netWorth.changePct;
          const spendingMonth = formatMonth(spending.period, 'long', true);
          const trendFirst = netWorth.trend[0];
          const trendLast = netWorth.trend[netWorth.trend.length - 1];

          return (
            <>
              <div className={styles.kpis}>
                <KpiCard
                  label="Net worth"
                  icon={<DataTrendingRegular />}
                  value={<Money value={netWorth.netWorth} />}
                  caption={
                    <>
                      {change >= 0 ? <ArrowUpRegular aria-hidden="true" /> : <ArrowDownRegular aria-hidden="true" />}
                      {change >= 0 ? 'Up' : 'Down'} {formatPercent(change, true)} this month
                    </>
                  }
                />
                <KpiCard label="Assets" icon={<BuildingBankRegular />} value={<Money value={netWorth.assets} />} />
                <KpiCard label="Liabilities" icon={<ReceiptRegular />} value={<Money value={netWorth.liabilities} />} />
              </div>

              <section className={styles.section} aria-labelledby="trend-heading">
                <div className={styles.sectionTitle}>
                  <DataTrendingRegular fontSize={24} aria-hidden="true" />
                  <Subtitle1 as="h2" id="trend-heading">
                    Net worth trend
                  </Subtitle1>
                  {trendFirst && trendLast ? (
                    <Text size={200} className={styles.hint}>
                      {formatMonth(trendFirst.month, 'long')} to {formatMonth(trendLast.month, 'long')}
                    </Text>
                  ) : null}
                </div>
                <TrendChart points={netWorth.trend} />
              </section>

              <section className={styles.section} aria-labelledby="breakdown-heading">
                <div className={styles.sectionTitle}>
                  <TableSimpleRegular fontSize={24} aria-hidden="true" />
                  <Subtitle1 as="h2" id="breakdown-heading">
                    Where your money is
                  </Subtitle1>
                  <Text size={200} className={styles.hint}>
                    {netWorth.breakdown.length} groups
                  </Text>
                </div>
                <div className={styles.tableWrap}>
                  <Table size="small">
                    <caption className="sr-only">Net worth by group</caption>
                    <TableHeader>
                      <TableRow>
                        <TableHeaderCell>Group</TableHeaderCell>
                        <TableHeaderCell className={styles.right}>Amount</TableHeaderCell>
                        <TableHeaderCell className={styles.right}>Share of assets</TableHeaderCell>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {netWorth.breakdown.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>{item.label}</TableCell>
                          <TableCell className={styles.right}>
                            <Money value={item.amount} />
                          </TableCell>
                          <TableCell className={styles.right}>
                            {item.sharePct === null ? (
                              <>
                                <span aria-hidden="true">{'\u2014'}</span>
                                <span className="sr-only">Not applicable</span>
                              </>
                            ) : (
                              <span className={styles.share}>
                                <ProgressBar
                                  className={styles.bar}
                                  value={item.sharePct / 100}
                                  aria-label={`${item.label} share of assets`}
                                />
                                <span className="num">{formatPercent(item.sharePct)}</span>
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </section>

              <section className={styles.section} aria-labelledby="spending-heading">
                <div className={styles.sectionTitle}>
                  <DataBarVerticalRegular fontSize={24} aria-hidden="true" />
                  <Subtitle1 as="h2" id="spending-heading">
                    Spending by category {'\u2014'} {spendingMonth}
                  </Subtitle1>
                </div>
                {spending.categories.length === 0 ? (
                  <Body1>No spending recorded for {spendingMonth}.</Body1>
                ) : (
                  <ul className={styles.spendGrid}>
                    {spending.categories.map((item) => (
                      <li key={item.category}>
                        <Card className={styles.spendCard}>
                          <Text weight="semibold">{item.category}</Text>
                          <Money value={item.amount} className={styles.spendAmount} />
                          <ProgressBar
                            value={spending.total > 0 ? item.amount / spending.total : 0}
                            aria-label={`${item.category} share of spending`}
                          />
                          <Text size={200} className={styles.hint}>
                            {formatPercent(spending.total > 0 ? (item.amount / spending.total) * 100 : 0)} of{' '}
                            {spendingMonth} spending
                          </Text>
                        </Card>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          );
        }}
      </DataBoundary>
    </div>
  );
}
