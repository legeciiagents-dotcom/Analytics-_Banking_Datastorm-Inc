import { Button, Card, Caption1, Text, makeStyles, tokens } from '@fluentui/react-components';
import { useNavigate } from 'react-router-dom';
import { accountLabel } from '@/lib/accounts';
import type { Account } from '@/types';
import { AppLink } from './AppLink';
import { InstitutionAvatar } from './InstitutionAvatar';
import { Lift } from './Lift';
import { Money } from './Money';
import { StatusBadge } from './StatusBadge';

const useStyles = makeStyles({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: tokens.spacingHorizontalL,
    rowGap: tokens.spacingVerticalS,
  },
  lead: {
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalM,
    minWidth: 0,
  },
  name: { fontWeight: tokens.fontWeightSemibold },
  meta: { display: 'block', color: tokens.colorNeutralForeground3 },
  trail: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: tokens.spacingHorizontalL,
    rowGap: tokens.spacingVerticalS,
  },
  amount: {
    fontSize: tokens.fontSizeBase500,
    fontWeight: tokens.fontWeightBold,
    minWidth: '9ch',
    textAlign: 'right',
  },
});

export function AccountRow({ account }: { account: Account }) {
  const styles = useStyles();
  const navigate = useNavigate();
  const label = accountLabel(account);

  return (
    <Lift>
      <Card className={styles.card} orientation="horizontal">
        <div className={styles.lead}>
          <InstitutionAvatar name={account.institutionName} />
          <div>
            <Text className={styles.name}>
              <AppLink to={`/accounts/${account.id}`}>{account.name}</AppLink>
            </Text>
            <Caption1 className={styles.meta}>
              {account.institutionName} {'\u00B7'} {account.mask ? `\u2022\u2022${account.mask}` : 'No account number'}
            </Caption1>
          </div>
        </div>
        <div className={styles.trail}>
          <Money value={account.balance} className={styles.amount} />
          <StatusBadge status={account.status} />
          {account.status === 'needs_reconnect' ? (
            <Button
              appearance="secondary"
              aria-label={`Reconnect ${label} at ${account.institutionName}`}
              onClick={() => navigate(`/connections?reconnect=${encodeURIComponent(account.institutionId)}`)}
            >
              Reconnect
            </Button>
          ) : null}
        </div>
      </Card>
    </Lift>
  );
}
