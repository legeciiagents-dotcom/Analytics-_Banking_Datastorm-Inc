import { Body1, Card, makeStyles, tokens } from '@fluentui/react-components';
import { BRAND_ACCENT } from '@/theme/brand';
import { formatCompactCurrency, formatCurrency, formatMonth, formatWholeCurrency } from '@/lib/format';
import type { TrendPoint } from '@/types';

const WIDTH = 640;
const HEIGHT = 240;
const PAD = { left: 64, right: 28, top: 32, bottom: 36 };
const STEP = 10_000;

const useStyles = makeStyles({
  card: { rowGap: tokens.spacingVerticalM },
  svg: { width: '100%', height: 'auto', display: 'block' },
  grid: { stroke: tokens.colorNeutralStroke2, strokeWidth: '1px' },
  axis: { fill: tokens.colorNeutralForeground3, fontSize: '12px' },
  value: { fill: tokens.colorNeutralForeground1, fontSize: '12px', fontWeight: 600 },
  casing: { fill: 'none', stroke: tokens.colorNeutralForeground1, strokeWidth: '5px', strokeLinecap: 'round', strokeLinejoin: 'round' },
  line: { fill: 'none', stroke: BRAND_ACCENT, strokeWidth: '2.5px', strokeLinecap: 'round', strokeLinejoin: 'round' },
  marker: { fill: BRAND_ACCENT, stroke: tokens.colorNeutralForeground1, strokeWidth: '2px' },
  summary: { color: tokens.colorNeutralForeground2 },
});

// The accent stroke is decorative: a dark casing, point markers, value labels and a data table carry the meaning.
export function TrendChart({ points }: { points: TrendPoint[] }) {
  const styles = useStyles();

  if (points.length < 2) {
    return (
      <Card>
        <Body1>Not enough history yet. The trend appears after a few monthly snapshots.</Body1>
      </Card>
    );
  }

  const values = points.map((p) => p.value);
  const yMin = Math.floor(Math.min(...values) / STEP) * STEP;
  const yMax = Math.max(Math.ceil(Math.max(...values) / STEP) * STEP, yMin + STEP);
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const x = (index: number): number => PAD.left + (plotWidth * index) / (points.length - 1);
  const y = (value: number): number => PAD.top + plotHeight * (1 - (value - yMin) / (yMax - yMin));
  const ticks = [0, 1, 2, 3].map((i) => yMin + ((yMax - yMin) * i) / 3);
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');

  const first = points[0];
  const last = points[points.length - 1];
  const change = last.value - first.value;
  const summary = `Net worth ${change >= 0 ? 'rose' : 'fell'} from ${formatWholeCurrency(first.value)} in ${formatMonth(first.month, 'long')} to ${formatWholeCurrency(last.value)} in ${formatMonth(last.month, 'long')}, a ${change >= 0 ? 'gain' : 'drop'} of ${formatWholeCurrency(Math.abs(change))} over ${points.length - 1} months.`;

  return (
    <Card className={styles.card}>
      <svg className={styles.svg} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={summary}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line className={styles.grid} x1={PAD.left} x2={WIDTH - PAD.right} y1={y(tick)} y2={y(tick)} />
            <text className={styles.axis} x={PAD.left - 8} y={y(tick) + 4} textAnchor="end">
              {formatCompactCurrency(tick)}
            </text>
          </g>
        ))}
        <path className={styles.casing} d={path} />
        <path className={styles.line} d={path} />
        {points.map((p, i) => (
          <g key={p.month}>
            <circle className={styles.marker} cx={x(i)} cy={y(p.value)} r={5} />
            <text className={styles.value} x={x(i)} y={y(p.value) - 12} textAnchor="middle">
              {formatCompactCurrency(p.value)}
            </text>
            <text className={styles.axis} x={x(i)} y={HEIGHT - 10} textAnchor="middle">
              {formatMonth(p.month)}
            </text>
          </g>
        ))}
      </svg>
      <Body1 className={styles.summary}>{summary}</Body1>
      <table className="sr-only">
        <caption>Net worth by month</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Net worth</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.month}>
              <th scope="row">{formatMonth(p.month, 'long')}</th>
              <td>{formatCurrency(p.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
