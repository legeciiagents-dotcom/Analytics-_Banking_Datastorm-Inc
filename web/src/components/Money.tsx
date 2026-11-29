import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { getMoneyParts } from '@/lib/format';

const useStyles = makeStyles({
  root: {
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  negative: { color: tokens.colorPaletteRedForeground1 },
  positive: { color: tokens.colorPaletteGreenForeground1 },
});

interface MoneyProps {
  value: number;
  signed?: boolean;
  className?: string;
}

export function Money({ value, signed = false, className }: MoneyProps) {
  const styles = useStyles();
  const { text, spokenText, tone } = getMoneyParts(value, signed);
  const classes = mergeClasses(
    styles.root,
    tone === 'negative' && styles.negative,
    tone === 'positive' && styles.positive,
    className,
  );

  if (tone === 'neutral') return <span className={classes}>{text}</span>;

  return (
    <span className={classes}>
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">{spokenText}</span>
    </span>
  );
}
