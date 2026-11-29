import { Spinner, makeStyles } from '@fluentui/react-components';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { AppShell } from '@/components/AppShell';
import { AccountDetail } from '@/pages/AccountDetail';
import { Connections } from '@/pages/Connections';
import { CreateAccount } from '@/pages/CreateAccount';
import { Dashboard } from '@/pages/Dashboard';
import { Login } from '@/pages/Login';
import { NetWorth } from '@/pages/NetWorth';

const useStyles = makeStyles({
  loading: { minHeight: '100vh', display: 'grid', placeItems: 'center' },
});

function FullPageLoading() {
  const styles = useStyles();
  return (
    <div className={styles.loading}>
      <Spinner label="Loading Analytics Banking…" role="status" />
    </div>
  );
}

function PublicOnly() {
  const { status } = useAuth();
  if (status === 'loading') return <FullPageLoading />;
  if (status === 'authenticated') return <Navigate to="/" replace />;
  return <Outlet />;
}

function Protected() {
  const { status } = useAuth();
  if (status === 'loading') return <FullPageLoading />;
  if (status === 'unauthenticated') return <Navigate to="/login" replace />;
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

export function App() {
  return (
    <Routes>
      <Route element={<PublicOnly />}>
        <Route path="/login" element={<Login />} />
        <Route path="/create-account" element={<CreateAccount />} />
      </Route>
      <Route element={<Protected />}>
        <Route index element={<Dashboard />} />
        <Route path="/accounts/:id" element={<AccountDetail />} />
        <Route path="/net-worth" element={<NetWorth />} />
        <Route path="/connections" element={<Connections />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
