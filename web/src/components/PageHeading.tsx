import { Title1, makeStyles, tokens } from '@fluentui/react-components';
import type { ReactNode } from 'react';

const useStyles = makeStyles({
  root: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalM,
  },
  heading: {
    ':focus': { outlineStyle: 'none' },
    ':focus-visible': {
      outlineStyle: 'solid',
      outlineWidth: '2px',
      outlineColor: tokens.colorStrokeFocus2,
      outlineOffset: '4px',
    },
  },
  title: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalM,
  },
});

interface PageHeadingProps {
  title: string;
  badge?: ReactNode;
  actions?: ReactNode;
}

// The h1 is the focus target after every route change (see AppShell).
export function PageHeading({ title, badge, actions }: PageHeadingProps) {
  const styles = useStyles();
  return (
    <div className={styles.root}>
      <div className={styles.title}>
        <Title1 as="h1" tabIndex={-1} data-page-heading="" className={styles.heading}>
          {title}
        </Title1>
        {badge}
      </div>
      {actions}
    </div>
  );
}
