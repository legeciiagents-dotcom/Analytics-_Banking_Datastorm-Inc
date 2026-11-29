import { Card, Caption1Strong, Text, makeStyles, tokens } from '@fluentui/react-components';
import type { ReactElement, ReactNode } from 'react';
import { Lift } from './Lift';

const useStyles = makeStyles({
  card: {
    rowGap: tokens.spacingVerticalXS,
    height: '100%',
  },
  label: {
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalS,
    color: tokens.colorNeutralForeground3,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  value: {
    fontSize: tokens.fontSizeHero700,
    lineHeight: tokens.lineHeightHero700,
    fontWeight: tokens.fontWeightBold,
    fontVariantNumeric: 'tabular-nums',
    color: tokens.colorNeutralForeground1,
  },
  caption: {
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalXS,
    color: tokens.colorNeutralForeground2,
  },
});

interface KpiCardProps {
  label: string;
  icon: ReactElement;
  value: ReactNode;
  caption?: ReactNode;
}

export function KpiCard({ label, icon, value, caption }: KpiCardProps) {
  const styles = useStyles();
  return (
    <Lift>
      <Card className={styles.card} role="group" aria-label={label}>
        <Caption1Strong className={styles.label}>
          <span aria-hidden="true">{icon}</span>
          {label}
        </Caption1Strong>
        <Text className={styles.value}>{value}</Text>
        {caption ? <Text size={200} className={styles.caption}>{caption}</Text> : null}
      </Card>
    </Lift>
  );
}
