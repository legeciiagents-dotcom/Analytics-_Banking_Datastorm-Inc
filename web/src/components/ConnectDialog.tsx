import {
  Body1,
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  MessageBar,
  MessageBarBody,
  Radio,
  RadioGroup,
  Spinner,
  Text,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { useState, type FormEvent } from 'react';
import { api } from '@/api';
import { useAsync } from '@/hooks/useAsync';
import { PROVIDER_NAMES } from '@/lib/accounts';
import { openProviderLink } from '@/lib/providerLink';
import type { Institution, ProviderId } from '@/types';

const useStyles = makeStyles({
  surface: { maxWidth: '560px' },
  content: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalL },
  providers: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
  },
});

interface ConnectDialogProps {
  reconnect: Institution | null;
  onClose: () => void;
  onConnected: (institution: Institution, wasReconnect: boolean) => void;
}

export function ConnectDialog({ reconnect, onClose, onConnected }: ConnectDialogProps) {
  const styles = useStyles();
  const [provider, setProvider] = useState<ProviderId>(reconnect?.provider ?? 'plaid');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const providers = useAsync(() => api.listProviders(), []);

  const providerName = PROVIDER_NAMES[provider];

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const token = await api.createLinkToken({ provider, institutionId: reconnect?.id });
      const publicToken = await openProviderLink(provider, token.linkToken);
      const institution = await api.exchangeLinkToken({ provider, publicToken });
      onConnected(institution, reconnect !== null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'The connection could not be completed.');
      setBusy(false);
    }
  };

  const title = reconnect ? `Reconnect ${reconnect.name}` : 'Connect an institution';

  return (
    <Dialog open modalType="modal" onOpenChange={(_, data) => (data.open ? undefined : onClose())}>
      <DialogSurface className={styles.surface}>
        <form onSubmit={onSubmit} noValidate>
          <DialogBody>
            <DialogTitle>{title}</DialogTitle>
            <DialogContent className={styles.content}>
              <Body1>
                Choose an aggregation provider, then find your bank, card, brokerage or wallet in its secure window.
                You sign in with your institution; Analytics Banking never sees your password.
              </Body1>

              <Field label="Provider">
                <RadioGroup
                  className={styles.providers}
                  value={provider}
                  onChange={(_, data) => setProvider(data.value as ProviderId)}
                >
                  {(providers.data ?? []).map((p) => (
                    <Radio key={p.id} value={p.id} label={p.name} />
                  ))}
                </RadioGroup>
              </Field>

              {reconnect ? (
                <Text>
                  Reconnecting <strong>{reconnect.name}</strong> resumes syncing all of its linked accounts.
                </Text>
              ) : null}

              {error ? (
                <div role="alert">
                  <MessageBar intent="error">
                    <MessageBarBody>{error}</MessageBarBody>
                  </MessageBar>
                </div>
              ) : null}
            </DialogContent>
            <DialogActions>
              <Button appearance="secondary" type="button" onClick={onClose} disabled={busy}>
                Cancel
              </Button>
              <Button
                appearance="primary"
                type="submit"
                disabled={busy}
                icon={busy ? <Spinner size="tiny" /> : undefined}
              >
                {busy ? 'Connecting…' : reconnect ? `Reconnect with ${providerName}` : `Continue to ${providerName}`}
              </Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
