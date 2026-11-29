import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { formatShortDate } from '@/lib/format';
import type { Transaction } from '@/types';
import { Money } from './Money';
import { StatusBadge } from './StatusBadge';

const useStyles = makeStyles({
  wrap: {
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
  amount: { textAlign: 'right', justifyContent: 'flex-end' },
  headerAmount: { justifyContent: 'flex-end' },
});

export interface TransactionRow {
  transaction: Transaction;
  accountLabel?: string;
}

interface TransactionsTableProps {
  caption: string;
  rows: TransactionRow[];
  showAccount?: boolean;
  busy?: boolean;
}

export function TransactionsTable({ caption, rows, showAccount = false, busy = false }: TransactionsTableProps) {
  const styles = useStyles();
  return (
    <div className={styles.wrap} aria-busy={busy}>
      <Table size="small">
        <caption className="sr-only">{caption}</caption>
        <TableHeader>
          <TableRow>
            <TableHeaderCell>Date</TableHeaderCell>
            <TableHeaderCell>Description</TableHeaderCell>
            {showAccount ? <TableHeaderCell>Account</TableHeaderCell> : null}
            <TableHeaderCell>Category</TableHeaderCell>
            <TableHeaderCell className={styles.headerAmount}>Amount</TableHeaderCell>
            {showAccount ? null : <TableHeaderCell>Status</TableHeaderCell>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ transaction, accountLabel }) => (
            <TableRow key={transaction.id}>
              <TableCell>{formatShortDate(transaction.date)}</TableCell>
              <TableCell>{transaction.description}</TableCell>
              {showAccount ? <TableCell>{accountLabel}</TableCell> : null}
              <TableCell>{transaction.category}</TableCell>
              <TableCell className={styles.amount}>
                <Money value={transaction.amount} signed />
              </TableCell>
              {showAccount ? null : (
                <TableCell>
                  <StatusBadge status={transaction.status} />
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
