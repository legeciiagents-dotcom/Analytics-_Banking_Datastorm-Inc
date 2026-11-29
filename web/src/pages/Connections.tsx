import {
  Body1,
  Button,
  Caption1,
  Card,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  MessageBarTitle,
  Spinner,
  Subtitle1,
  Text,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import {
  AddRegular,
  ArrowSyncRegular,
  DeleteRegular,
  DismissRegular,
  PlugDisconnectedRegular,
  ShieldCheckmarkRegular,
} from '@fluentui/react-icons';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '@/api';
import { ConnectDialog } from '@/components/ConnectDialog';
import { DataBoundary, EmptyState, SkeletonRows } from '@/components/DataBoundary';
import { InstitutionAvatar } from '@/components/InstitutionAvatar';
import { Lift } from '@/components/Lift';
import { PageHeading } from '@/components/PageHeading';
import { StatusBadge } from '@/components/StatusBadge';
import { useInstitutions } from '@/hooks/useData';
import { usePageTitle } from '@/hooks/usePageTitle';
import { PROVIDER_NAMES } from '@/lib/accounts';
import { formatRelativeTime } from '@/lib/format';
import type { Institution } from '@/types';

const useStyles = makeStyles({
  page: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalL },
  section: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM },
  sectionHeader: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalM },
  hint: { color: tokens.colorNeutralForeground3 },
  list: { listStyleType: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: tokens.spacingHorizontalL,
    rowGap: tokens.spacingVerticalS,
  },
  lead: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalM, minWidth: 0 },
  name: { display: 'block', fontWeight: tokens.fontWeightSemibold },
  trail: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalS },
  danger: {
    color: tokens.colorPaletteRedForeground1,
    borderTopColor: tokens.colorPaletteRedForeground1,
    borderRightColor: tokens.colorPaletteRedForeground1,
    borderBottomColor: tokens.colorPaletteRedForeground1,
    borderLeftColor: tokens.colorPaletteRedForeground1,
  },
  privacy: { rowGap: tokens.spacingVerticalS },
});

type Notice = { intent: 'success' | 'error' | 'warning'; title: string; text: string };

export function Connections() {
  usePageTitle('Connections');
  const styles = useStyles();
  const state = useInstitutions();
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<{ open: boolean; reconnect: Institution | null; key: number }>({
    open: false,
    reconnect: null,
    key: 0,
  });
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  const openDialog = (reconnect: Institution | null) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDialog((d) => ({ open: true, reconnect, key: d.key + 1 }));
  };

  const closeDialog = () => {
    setDialog((d) => ({ ...d, open: false }));
    if (params.has('reconnect')) {
      params.delete('reconnect');
      setParams(params, { replace: true });
    }
    requestAnimationFrame(() => opener.current?.focus());
  };

  // Arriving from a "Reconnect" button elsewhere opens the dialog for that institution once the list has loaded.
  const reconnectId = params.get('reconnect');
  useEffect(() => {
    if (!reconnectId || !state.data) return;
    const target = state.data.find((i) => i.id === reconnectId);
    if (target) openDialog(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reconnectId, state.data]);

  const sync = async (institution: Institution) => {
    setPending(institution.id);
    setNotice(null);
    try {
      await api.syncInstitution(institution.id);
      setNotice({ intent: 'success', title: 'Sync requested', text: `${institution.name} is refreshing. Balances update shortly.` });
      state.reload();
    } catch (err: unknown) {
      setNotice({ intent: 'error', title: `Couldn't sync ${institution.name}`, text: err instanceof Error ? err.message : 'Try again.' });
    } finally {
      setPending(null);
    }
  };

  const disconnect = async (institution: Institution) => {
    const confirmed = window.confirm(
      `Disconnect ${institution.name}? Its ${institution.accountCount} linked ${institution.accountCount === 1 ? 'account' : 'accounts'} and all synced data will be deleted. This cannot be undone.`,
    );
    if (!confirmed) return;
    setPending(institution.id);
    setNotice(null);
    try {
      await api.deleteInstitution(institution.id);
      setNotice({ intent: 'success', title: 'Institution disconnected', text: `${institution.name} and its data were removed.` });
      state.reload();
    } catch (err: unknown) {
      setNotice({ intent: 'error', title: `Couldn't disconnect ${institution.name}`, text: err instanceof Error ? err.message : 'Try again.' });
    } finally {
      setPending(null);
    }
  };

  const deleteAll = async () => {
    const confirmed = window.confirm(
      'Delete all of your data? Every linked institution, account and transaction will be permanently removed. This cannot be undone.',
    );
    if (!confirmed) return;
    setPending('all');
    setNotice(null);
    try {
      await api.deleteMyData();
      setNotice({ intent: 'success', title: 'Data deleted', text: 'All linked institutions and their data were removed.' });
      state.reload();
    } catch (err: unknown) {
      setNotice({ intent: 'error', title: "Couldn't delete your data", text: err instanceof Error ? err.message : 'Try again.' });
    } finally {
      setPending(null);
    }
  };

  const needsReconnect = (state.data ?? []).filter((i) => i.status === 'needs_reconnect');

  return (
    <div className={styles.page}>
      <PageHeading
        title="Connections"
        actions={
          <Button appearance="primary" icon={<AddRegular />} onClick={() => openDialog(null)}>
            Connect an institution
          </Button>
        }
      />

      <div role="status" aria-live="polite">
        {notice ? (
          <MessageBar intent={notice.intent}>
            <MessageBarBody>
              <MessageBarTitle>{notice.title}</MessageBarTitle>
              {notice.text}
            </MessageBarBody>
            <MessageBarActions
              containerAction={
                <Button appearance="transparent" aria-label="Dismiss message" icon={<DismissRegular />} onClick={() => setNotice(null)} />
              }
            />
          </MessageBar>
        ) : null}
      </div>

      {needsReconnect.map((institution) => (
        <div key={institution.id} role="alert">
          <MessageBar intent="warning" layout="multiline">
            <MessageBarBody>
              <MessageBarTitle>{`Couldn't refresh ${institution.name}`}</MessageBarTitle>
              The {PROVIDER_NAMES[institution.provider]} connection expired {formatRelativeTime(institution.lastSyncedAt)}.
              Reconnect to resume syncing.
            </MessageBarBody>
            <MessageBarActions>
              <Button onClick={() => openDialog(institution)}>Reconnect {institution.name}</Button>
            </MessageBarActions>
          </MessageBar>
        </div>
      ))}

      <DataBoundary
        state={state}
        loadingLabel="Loading linked institutions…"
        errorTitle="Couldn't load your connections"
        skeleton={<SkeletonRows count={4} />}
        isEmpty={(data) => data.length === 0}
        empty={
          <EmptyState
            icon={<PlugDisconnectedRegular />}
            title="No institutions connected"
            body="Pick a provider, search for your bank, card issuer, brokerage or wallet and sign in with them directly."
            action={
              <Button appearance="primary" icon={<AddRegular />} onClick={() => openDialog(null)}>
                Connect your first institution
              </Button>
            }
          />
        }
      >
        {(institutions) => {
          const accountTotal = institutions.reduce((sum, i) => sum + i.accountCount, 0);
          return (
            <section className={styles.section} aria-labelledby="linked-heading">
              <div className={styles.sectionHeader}>
                <Subtitle1 as="h2" id="linked-heading">
                  Linked institutions
                </Subtitle1>
                <Body1 className={styles.hint}>
                  {institutions.length} institutions {'\u00B7'} {accountTotal} accounts
                </Body1>
              </div>
              <ul className={styles.list}>
                {institutions.map((institution) => {
                  const working = pending === institution.id;
                  return (
                    <li key={institution.id}>
                      <Lift>
                        <Card className={styles.row} orientation="horizontal">
                          <div className={styles.lead}>
                            <InstitutionAvatar name={institution.name} />
                            <div>
                              <Text as="h3" className={styles.name}>
                                {institution.name}
                              </Text>
                              <Caption1 className={styles.hint}>
                                {PROVIDER_NAMES[institution.provider]} {'\u00B7'} {institution.accountCount}{' '}
                                {institution.accountCount === 1 ? 'account' : 'accounts'} {'\u00B7'} Last synced{' '}
                                {formatRelativeTime(institution.lastSyncedAt)}
                              </Caption1>
                            </div>
                          </div>
                          <div className={styles.trail}>
                            <StatusBadge status={institution.status} />
                            {institution.status === 'needs_reconnect' ? (
                              <Button
                                appearance="primary"
                                aria-label={`Reconnect ${institution.name}`}
                                onClick={() => openDialog(institution)}
                              >
                                Reconnect
                              </Button>
                            ) : (
                              <Button
                                aria-label={`Sync ${institution.name} now`}
                                icon={working ? <Spinner size="tiny" /> : <ArrowSyncRegular />}
                                disabled={working}
                                onClick={() => void sync(institution)}
                              >
                                Sync now
                              </Button>
                            )}
                            <Button
                              appearance="outline"
                              className={styles.danger}
                              aria-label={`Disconnect ${institution.name}`}
                              icon={<DeleteRegular />}
                              disabled={working}
                              onClick={() => void disconnect(institution)}
                            >
                              Disconnect
                            </Button>
                          </div>
                        </Card>
                      </Lift>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        }}
      </DataBoundary>

      <Card className={styles.privacy} aria-labelledby="privacy-heading">
        <Subtitle1 as="h2" id="privacy-heading">
          <ShieldCheckmarkRegular aria-hidden="true" /> Your data
        </Subtitle1>
        <Body1>
          Delete every linked institution, account and transaction stored for you. You can connect again at any time.
        </Body1>
        <div>
          <Button
            appearance="outline"
            className={styles.danger}
            icon={pending === 'all' ? <Spinner size="tiny" /> : <DeleteRegular />}
            disabled={pending !== null}
            onClick={() => void deleteAll()}
          >
            Delete all my data
          </Button>
        </div>
      </Card>

      {dialog.open ? (
        <ConnectDialog
          key={dialog.key}
          reconnect={dialog.reconnect}
          onClose={closeDialog}
          onConnected={(institution, wasReconnect) => {
            setDialog((d) => ({ ...d, open: false }));
            if (params.has('reconnect')) {
              params.delete('reconnect');
              setParams(params, { replace: true });
            }
            setNotice({
              intent: 'success',
              title: wasReconnect ? 'Reconnected' : 'Institution connected',
              text: `${institution.name} is linked through ${PROVIDER_NAMES[institution.provider]} and syncing.`,
            });
            state.reload();
            requestAnimationFrame(() => opener.current?.focus());
          }}
        />
      ) : null}
    </div>
  );
}
