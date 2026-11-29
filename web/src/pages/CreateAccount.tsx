import {
  Body1,
  Button,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Spinner,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { useState, type FormEvent } from 'react';
import { ApiError } from '@/api/types';
import { LinkButton } from '@/components/AppLink';
import { AuthLayout } from '@/components/AuthLayout';
import { useAuth } from '@/auth/AuthProvider';
import { usePageTitle } from '@/hooks/usePageTitle';

const MIN_PASSWORD_LENGTH = 12;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const useStyles = makeStyles({
  form: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM },
  alt: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, paddingTop: tokens.spacingVerticalS },
});

interface FieldErrors {
  email?: string;
  password?: string;
  confirm?: string;
}

export function validateCreateAccount(email: string, password: string, confirm: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address, like name@example.com.';
  if (password.length < MIN_PASSWORD_LENGTH) errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (confirm !== password) errors.confirm = 'Passwords do not match.';
  return errors;
}

export function CreateAccount() {
  usePageTitle('Create account');
  const styles = useStyles();
  const { createAccount } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdEmail, setCreatedEmail] = useState<string | null>(null);

  const errors = submitted ? validateCreateAccount(email, password, confirm) : {};

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    setError(null);
    if (Object.keys(validateCreateAccount(email, password, confirm)).length > 0) return;
    setBusy(true);
    try {
      const user = await createAccount({ email, password, displayName });
      setCreatedEmail(user.email);
    } catch (err: unknown) {
      setError(
        err instanceof ApiError && err.status === 409
          ? err.message
          : err instanceof Error
            ? err.message
            : 'The account could not be created. Try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  if (createdEmail) {
    return (
      <AuthLayout title="Account created">
        <div role="status">
          <MessageBar intent="success">
            <MessageBarBody>
              <MessageBarTitle>You&rsquo;re all set</MessageBarTitle>
              {createdEmail} is ready to use.
            </MessageBarBody>
          </MessageBar>
        </div>
        <LinkButton to="/login" appearance="primary">
          Go to sign in
        </LinkButton>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create account">
      <Body1>Create an account to link your institutions and track your net worth.</Body1>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        {error ? (
          <div role="alert">
            <MessageBar intent="error">
              <MessageBarBody>
                <MessageBarTitle>Couldn&rsquo;t create the account</MessageBarTitle>
                {error}
              </MessageBarBody>
            </MessageBar>
          </div>
        ) : null}
        <Field label="Name" hint="Optional. Shown in the header.">
          <Input autoComplete="name" value={displayName} onChange={(_, d) => setDisplayName(d.value)} />
        </Field>
        <Field label="Email" required validationState={errors.email ? 'error' : 'none'} validationMessage={errors.email}>
          <Input type="email" autoComplete="email" value={email} onChange={(_, d) => setEmail(d.value)} />
        </Field>
        <Field
          label="Password"
          required
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          validationState={errors.password ? 'error' : 'none'}
          validationMessage={errors.password}
        >
          <Input type="password" autoComplete="new-password" value={password} onChange={(_, d) => setPassword(d.value)} />
        </Field>
        <Field
          label="Confirm password"
          required
          validationState={errors.confirm ? 'error' : 'none'}
          validationMessage={errors.confirm}
        >
          <Input type="password" autoComplete="new-password" value={confirm} onChange={(_, d) => setConfirm(d.value)} />
        </Field>
        <Button type="submit" appearance="primary" disabled={busy} icon={busy ? <Spinner size="tiny" /> : undefined}>
          {busy ? 'Creating account…' : 'Create my account'}
        </Button>
      </form>
      <div className={styles.alt}>
        <Body1>Already have an account?</Body1>
        <LinkButton to="/login" appearance="secondary">
          Back to sign in
        </LinkButton>
      </div>
    </AuthLayout>
  );
}
