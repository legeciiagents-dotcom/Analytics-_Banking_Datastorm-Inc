import { Badge } from '@fluentui/react-components';
import { CheckmarkCircleRegular, ClockRegular, WarningRegular } from '@fluentui/react-icons';
import type { AccountStatus, InstitutionStatus, TransactionStatus } from '@/types';

type KnownStatus = AccountStatus | InstitutionStatus | TransactionStatus;

const CONFIG: Record<KnownStatus, { label: string; color: 'success' | 'warning'; icon: JSX.Element }> = {
  synced: { label: 'Synced', color: 'success', icon: <CheckmarkCircleRegular /> },
  connected: { label: 'Connected', color: 'success', icon: <CheckmarkCircleRegular /> },
  posted: { label: 'Posted', color: 'success', icon: <CheckmarkCircleRegular /> },
  needs_reconnect: { label: 'Needs reconnect', color: 'warning', icon: <WarningRegular /> },
  pending: { label: 'Pending', color: 'warning', icon: <ClockRegular /> },
};

// Status is always icon plus text, never colour alone.
export function StatusBadge({ status }: { status: KnownStatus }) {
  const { label, color, icon } = CONFIG[status];
  return (
    <Badge appearance="tint" shape="rounded" color={color} icon={icon}>
      {label}
    </Badge>
  );
}
