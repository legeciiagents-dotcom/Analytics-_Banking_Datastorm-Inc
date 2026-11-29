import {
  Body1,
  Button,
  Card,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  MessageBarTitle,
  Skeleton,
  SkeletonItem,
  Title3,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { ArrowClockwiseRegular } from '@fluentui/react-icons';
import type { ReactElement, ReactNode } from 'react';
import { ApiError } from '@/api/types';
import type { AsyncState } from '@/hooks/useAsync';

const useStyles = makeStyles({
  empty: {
    alignItems: 'center',
    textAlign: 'center',
    paddingTop: tokens.spacingVerticalXXL,
    paddingBottom: tokens.spacingVerticalXXL,
    rowGap: tokens.spacingVerticalM,
  },
  emptyIcon: {
    fontSize: '64px',
    lineHeight: 0,
    color: tokens.colorBrandForeground1,
  },
  emptyBody: {
    maxWidth: '48ch',
    color: tokens.colorNeutralForeground2,
  },
  skeletonRow: {
    display: 'grid',
    rowGap: tokens.spacingVerticalM,
  },
  skeletonCards: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    columnGap: tokens.spacingHorizontalM,
  },
});

interface EmptyStateProps {
  icon: ReactElement;
  title: string;
  body: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, body, action }: EmptyStateProps) {
  const styles = useStyles();
  return (
    <Card appearance="outline" className={styles.empty}>
      <span className={styles.emptyIcon} aria-hidden="true">
        {icon}
      </span>
      <Title3 as="h2">{title}</Title3>
      <Body1 className={styles.emptyBody}>{body}</Body1>
      {action}
    </Card>
  );
}

interface ErrorStateProps {
  title: string;
  message: string;
  onRetry: () => void;
}

export function ErrorState({ title, message, onRetry }: ErrorStateProps) {
  return (
    <div role="alert">
      <MessageBar intent="error" layout="multiline">
        <MessageBarBody>
          <MessageBarTitle>{title}</MessageBarTitle>
          {message}
        </MessageBarBody>
        <MessageBarActions>
          <Button icon={<ArrowClockwiseRegular />} onClick={onRetry}>
            Retry
          </Button>
        </MessageBarActions>
      </MessageBar>
    </div>
  );
}

export function LoadingRegion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div aria-busy="true">
      <p role="status" className="sr-only">
        {label}
      </p>
      {children}
    </div>
  );
}

export function SkeletonRows({ count, height = 56 }: { count: number; height?: 16 | 20 | 24 | 28 | 32 | 36 | 40 | 48 | 56 | 64 | 72 | 96 | 120 | 128 }) {
  const styles = useStyles();
  return (
    <Skeleton className={styles.skeletonRow} aria-label="Loading content">
      {Array.from({ length: count }, (_, index) => (
        <SkeletonItem key={index} size={height} />
      ))}
    </Skeleton>
  );
}

export function SkeletonCards({ count }: { count: number }) {
  const styles = useStyles();
  return (
    <Skeleton className={styles.skeletonCards} aria-label="Loading content">
      {Array.from({ length: count }, (_, index) => (
        <SkeletonItem key={index} size={96} />
      ))}
    </Skeleton>
  );
}

interface DataBoundaryProps<T> {
  state: AsyncState<T>;
  loadingLabel: string;
  skeleton: ReactNode;
  errorTitle: string;
  isEmpty: (data: T) => boolean;
  empty: ReactNode;
  notFound?: ReactNode;
  children: (data: T) => ReactNode;
}

// Renders exactly one of: loading, error (with Retry), empty, or data.
export function DataBoundary<T>({
  state,
  loadingLabel,
  skeleton,
  errorTitle,
  isEmpty,
  empty,
  notFound,
  children,
}: DataBoundaryProps<T>) {
  if (state.error) {
    if (notFound && state.error instanceof ApiError && state.error.status === 404) return <>{notFound}</>;
    return <ErrorState title={errorTitle} message={state.error.message} onRetry={state.reload} />;
  }
  if (state.data === null) return <LoadingRegion label={loadingLabel}>{skeleton}</LoadingRegion>;
  if (isEmpty(state.data)) return <>{empty}</>;
  return <>{children(state.data)}</>;
}
