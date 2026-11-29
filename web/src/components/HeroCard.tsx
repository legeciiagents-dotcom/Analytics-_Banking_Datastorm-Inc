import { Body1, Caption1Strong, Title1, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import type { ReactElement, ReactNode } from 'react';
import { BRAND_ACCENT, BRAND_PRIMARY } from '@/theme/brand';
import { LinkButton } from './AppLink';

const useStyles = makeStyles({
  hero: {
    position: 'relative',
    overflowX: 'hidden',
    overflowY: 'hidden',
    borderRadius: tokens.borderRadiusXLarge,
    backgroundImage: `linear-gradient(135deg, ${BRAND_PRIMARY} 0%, #3a0a47 100%)`,
    color: '#ffffff',
    boxShadow: tokens.shadow8,
  },
  mesh: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    opacity: 0.7,
  },
  content: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalM,
    paddingTop: tokens.spacingVerticalXXXL,
    paddingBottom: tokens.spacingVerticalXXXL,
    paddingLeft: tokens.spacingHorizontalXXXL,
    paddingRight: tokens.spacingHorizontalXXXL,
  },
  eyebrow: {
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalS,
    textTransform: 'uppercase',
    letterSpacing: '0.12em',
    color: '#ffffff',
  },
  dot: {
    width: '6px',
    height: '6px',
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: BRAND_ACCENT,
  },
  headline: {
    color: '#ffffff',
    maxWidth: '24ch',
    lineHeight: '1.1',
    letterSpacing: '-0.01em',
  },
  subtitle: {
    color: '#ffffff',
    opacity: 0.92,
    maxWidth: '60ch',
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: tokens.spacingHorizontalM,
    rowGap: tokens.spacingVerticalS,
    marginTop: tokens.spacingVerticalS,
  },
  focusRing: {
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: '2px', outlineColor: '#ffffff', outlineOffset: '2px' },
    '&[data-fui-focus-visible]': { outlineStyle: 'solid', outlineWidth: '2px', outlineColor: '#ffffff', outlineOffset: '2px' },
  },
  primaryAction: {
    backgroundColor: BRAND_ACCENT,
    color: '#0f172a',
    borderTopColor: BRAND_ACCENT,
    borderRightColor: BRAND_ACCENT,
    borderBottomColor: BRAND_ACCENT,
    borderLeftColor: BRAND_ACCENT,
    ':hover': { backgroundColor: '#5fe655', color: '#0f172a' },
    ':hover:active': { backgroundColor: '#1fb814', color: '#0f172a' },
  },
  secondaryAction: {
    backgroundColor: 'transparent',
    color: '#ffffff',
    borderTopColor: '#ffffff',
    borderRightColor: '#ffffff',
    borderBottomColor: '#ffffff',
    borderLeftColor: '#ffffff',
    ':hover': { backgroundColor: 'rgba(255, 255, 255, 0.16)', color: '#ffffff' },
    ':hover:active': { backgroundColor: 'rgba(255, 255, 255, 0.28)', color: '#ffffff' },
  },
});

interface HeroActionProps {
  to: string;
  variant: 'primary' | 'secondary';
  icon?: ReactElement;
  children: ReactNode;
}

// Primary uses the accent as a fill with dark text; the accent is never used as text on a light surface.
export function HeroAction({ to, variant, icon, children }: HeroActionProps) {
  const styles = useStyles();
  return (
    <LinkButton
      to={to}
      appearance={variant === 'primary' ? 'primary' : 'outline'}
      icon={icon}
      className={mergeClasses(styles.focusRing, variant === 'primary' ? styles.primaryAction : styles.secondaryAction)}
    >
      {children}
    </LinkButton>
  );
}

interface HeroCardProps {
  eyebrow: string;
  headline: string;
  subtitle: string;
  children: ReactNode;
}

export function HeroCard({ eyebrow, headline, subtitle, children }: HeroCardProps) {
  const styles = useStyles();
  return (
    <section className={styles.hero} aria-labelledby="hero-headline">
      <svg className={styles.mesh} aria-hidden="true" focusable="false" viewBox="0 0 800 400" preserveAspectRatio="none">
        <defs>
          <radialGradient id="hero-mesh-a" cx="100%" cy="100%" r="70%">
            <stop offset="0%" stopColor={BRAND_ACCENT} stopOpacity="0.32" />
            <stop offset="100%" stopColor={BRAND_ACCENT} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="hero-mesh-b" cx="0%" cy="0%" r="70%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="400" fill="url(#hero-mesh-a)" />
        <rect width="800" height="400" fill="url(#hero-mesh-b)" />
      </svg>
      <div className={styles.content}>
        <Caption1Strong className={styles.eyebrow}>
          <span className={styles.dot} aria-hidden="true" />
          {eyebrow}
        </Caption1Strong>
        <Title1 as="h2" id="hero-headline" className={styles.headline}>
          {headline}
        </Title1>
        <Body1 className={styles.subtitle}>{subtitle}</Body1>
        <div className={styles.actions}>{children}</div>
      </div>
    </section>
  );
}
