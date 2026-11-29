import {
  Avatar,
  Caption1,
  Divider,
  Subtitle1,
  Tab,
  TabList,
  Text,
  Toolbar,
  ToolbarButton,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import {
  BuildingBankRegular,
  DataTrendingRegular,
  DesktopRegular,
  GridRegular,
  PlugConnectedRegular,
  SignOutRegular,
  WeatherMoonRegular,
  WeatherSunnyRegular,
} from '@fluentui/react-icons';
import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { BRAND_PRIMARY } from '@/theme/brand';
import { useThemeMode, type ThemeMode } from '@/theme/ThemeProvider';
import { PageTransition } from './PageTransition';

const useStyles = makeStyles({
  root: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: tokens.colorNeutralBackground2,
    color: tokens.colorNeutralForeground1,
  },
  header: {
    position: 'sticky',
    top: 0,
    zIndex: 5,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: tokens.spacingHorizontalL,
    paddingTop: tokens.spacingVerticalS,
    paddingBottom: tokens.spacingVerticalS,
    paddingLeft: tokens.spacingHorizontalXXL,
    paddingRight: tokens.spacingHorizontalXXL,
    backgroundColor: tokens.colorNeutralBackground1,
    borderBottomWidth: '1px',
    borderBottomStyle: 'solid',
    borderBottomColor: tokens.colorNeutralStroke2,
    boxShadow: tokens.shadow2,
  },
  brand: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalM },
  logo: {
    width: '32px',
    height: '32px',
    display: 'grid',
    placeItems: 'center',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: BRAND_PRIMARY,
    color: '#ffffff',
    fontSize: '20px',
  },
  user: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS },
  nav: {
    paddingLeft: tokens.spacingHorizontalXXL,
    paddingRight: tokens.spacingHorizontalXXL,
    backgroundColor: tokens.colorNeutralBackground1,
    borderBottomWidth: '1px',
    borderBottomStyle: 'solid',
    borderBottomColor: tokens.colorNeutralStroke2,
  },
  main: {
    flexGrow: 1,
    width: '100%',
    maxWidth: '1200px',
    marginLeft: 'auto',
    marginRight: 'auto',
    paddingTop: tokens.spacingVerticalXXL,
    paddingBottom: tokens.spacingVerticalXXL,
    paddingLeft: tokens.spacingHorizontalXXL,
    paddingRight: tokens.spacingHorizontalXXL,
    '@media (max-width: 720px)': {
      paddingLeft: tokens.spacingHorizontalL,
      paddingRight: tokens.spacingHorizontalL,
    },
    ':focus': { outlineStyle: 'none' },
  },
  footer: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: tokens.spacingHorizontalL,
    paddingTop: tokens.spacingVerticalL,
    paddingBottom: tokens.spacingVerticalL,
    paddingLeft: tokens.spacingHorizontalXXL,
    paddingRight: tokens.spacingHorizontalXXL,
    color: tokens.colorNeutralForeground3,
  },
});

const NEXT_MODE: Record<ThemeMode, ThemeMode> = { light: 'dark', dark: 'system', system: 'light' };
const MODE_LABEL: Record<ThemeMode, string> = { light: 'Light', dark: 'Dark', system: 'System' };
const MODE_ICON: Record<ThemeMode, JSX.Element> = {
  light: <WeatherSunnyRegular />,
  dark: <WeatherMoonRegular />,
  system: <DesktopRegular />,
};

function navValue(pathname: string): string {
  if (pathname.startsWith('/net-worth')) return '/net-worth';
  if (pathname.startsWith('/connections')) return '/connections';
  return '/';
}

export function AppShell({ children }: { children: ReactNode }) {
  const styles = useStyles();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const { mode, setMode } = useThemeMode();
  const firstRender = useRef(true);

  // Move focus to the page heading after each route change so keyboard and screen reader users land on new content.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    document.querySelector<HTMLElement>('[data-page-heading]')?.focus({ preventScroll: false });
  }, [pathname]);

  const nextMode = NEXT_MODE[mode];

  return (
    <div className={styles.root}>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.logo} aria-hidden="true">
            <BuildingBankRegular />
          </span>
          <Subtitle1 as="p">Analytics Banking</Subtitle1>
        </div>
        <Toolbar aria-label="Account and display settings">
          <ToolbarButton
            icon={MODE_ICON[mode]}
            aria-label={`Theme: ${MODE_LABEL[mode]}. Switch to ${MODE_LABEL[nextMode]}.`}
            onClick={() => setMode(nextMode)}
          >
            {MODE_LABEL[mode]}
          </ToolbarButton>
          {user ? (
            <span className={styles.user}>
              <Avatar name={user.displayName} color="brand" size={32} aria-hidden="true" />
              <Text>{user.displayName}</Text>
            </span>
          ) : null}
          <ToolbarButton
            icon={<SignOutRegular />}
            onClick={() => {
              void logout().then(() => navigate('/login'));
            }}
          >
            Sign out
          </ToolbarButton>
        </Toolbar>
      </header>

      <nav className={styles.nav} aria-label="Primary">
        <TabList
          selectedValue={navValue(pathname)}
          onTabSelect={(_, data) => navigate(String(data.value))}
          size="large"
        >
          <Tab value="/" icon={<GridRegular />}>
            Dashboard
          </Tab>
          <Tab value="/net-worth" icon={<DataTrendingRegular />}>
            Net Worth
          </Tab>
          <Tab value="/connections" icon={<PlugConnectedRegular />}>
            Connections
          </Tab>
        </TabList>
      </nav>

      <main id="main" tabIndex={-1} className={styles.main}>
        <PageTransition>{children}</PageTransition>
      </main>

      <footer>
        <Divider />
        <div className={styles.footer}>
          <Caption1>&copy; Analytics Banking</Caption1>
          <Caption1>Balances reflect each provider&rsquo;s most recent sync.</Caption1>
        </div>
      </footer>
    </div>
  );
}
