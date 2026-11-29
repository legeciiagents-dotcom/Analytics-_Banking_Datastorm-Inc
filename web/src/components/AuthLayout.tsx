import { Card, Subtitle1, Title2, makeStyles, tokens } from '@fluentui/react-components';
import { BuildingBankRegular } from '@fluentui/react-icons';
import type { ReactNode } from 'react';
import { BRAND_PRIMARY } from '@/theme/brand';

const useStyles = makeStyles({
  root: {
    minHeight: '100vh',
    display: 'grid',
    placeItems: 'center',
    paddingTop: tokens.spacingVerticalXXL,
    paddingBottom: tokens.spacingVerticalXXL,
    paddingLeft: tokens.spacingHorizontalL,
    paddingRight: tokens.spacingHorizontalL,
    backgroundColor: tokens.colorNeutralBackground2,
  },
  wrap: { width: '100%', maxWidth: '440px', display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalL },
  brand: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalM },
  logo: {
    width: '36px',
    height: '36px',
    display: 'grid',
    placeItems: 'center',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: BRAND_PRIMARY,
    color: '#ffffff',
    fontSize: '22px',
  },
  card: { rowGap: tokens.spacingVerticalM, padding: tokens.spacingHorizontalXXL },
});

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <div className={styles.root}>
      <a className="skip-link" href="#auth-main">
        Skip to main content
      </a>
      <div className={styles.wrap}>
        <div className={styles.brand}>
          <span className={styles.logo} aria-hidden="true">
            <BuildingBankRegular />
          </span>
          <Subtitle1 as="p">Analytics Banking</Subtitle1>
        </div>
        <main id="auth-main" tabIndex={-1}>
          <Card className={styles.card}>
            <Title2 as="h1">{title}</Title2>
            {children}
          </Card>
        </main>
      </div>
    </div>
  );
}
