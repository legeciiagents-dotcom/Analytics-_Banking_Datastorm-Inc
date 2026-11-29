import {
  Body1,
  Button,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Spinner,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { PersonAddRegular } from '@fluentui/react-icons';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { LinkButton } from '@/components/AppLink';
import { AuthLayout } from '@/components/AuthLayout';
import { useAuth } from '@/auth/AuthProvider';
import { usePageTitle } from '@/hooks/usePageTitle';

const useStyles = makeStyles({
  form: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM },
  alt: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, paddingTop: tokens.spacingVerticalS },
});

export function Login() {
  usePageTitle('Sign in');
  const styles = useStyles();
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailError = submitted && email.trim() === '' ? 'Enter your email address.' : undefined;
  const passwordError = submitted && password === '' ? 'Enter your password.' : undefined;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    setError(null);
    if (email.trim() === '' || password === '') return;
    setBusy(true);
    try {
      await login({ email, password });
      navigate('/', { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign in failed. Try again.');
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Sign in">
      <Body1>Sign in to see every linked account, your net worth and spending.</Body1>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        {error ? (
          <div role="alert">
            <MessageBar intent="error">
              <MessageBarBody>{error}</MessageBarBody>
            </MessageBar>
          </div>
        ) : null}
        <Field label="Email" required validationState={emailError ? 'error' : 'none'} validationMessage={emailError}>
          <Input type="email" autoComplete="username" value={email} onChange={(_, d) => setEmail(d.value)} />
        </Field>
        <Field label="Password" required validationState={passwordError ? 'error' : 'none'} validationMessage={passwordError}>
          <Input type="password" autoComplete="current-password" value={password} onChange={(_, d) => setPassword(d.value)} />
        </Field>
        <Button type="submit" appearance="primary" disabled={busy} icon={busy ? <Spinner size="tiny" /> : undefined}>
          {busy ? 'Signing in…' : 'Sign in to Analytics Banking'}
        </Button>
      </form>
      <div className={styles.alt}>
        <Body1>New here?</Body1>
        <LinkButton to="/create-account" appearance="secondary" icon={<PersonAddRegular />}>
          Create account
        </LinkButton>
      </div>
    </AuthLayout>
  );
}
