import type { IAggregationProvider, ProviderAccount, ProviderTransaction } from '../interfaces/IAggregationProvider';
import { ProviderError, NotFoundError } from '../../errors/errorTypes';
import { createRepositories } from '../repositories';
import type { InstitutionRecord } from '../repositories/InstitutionRepository';
import type { ServiceRegistry } from '../registry';
import { invalidateAnalyticsCache, recordSnapshot } from './analytics';
import { loadCredential } from './credentials';

const HISTORY_DAYS = 90;

export interface ProviderSnapshot {
  accounts: ProviderAccount[];
  transactions: ProviderTransaction[];
}

export async function fetchProviderSnapshot(
  provider: IAggregationProvider,
  credential: string,
): Promise<ProviderSnapshot> {
  const since = new Date(Date.now() - HISTORY_DAYS * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [accounts, transactions] = await Promise.all([
    provider.fetchAccounts(credential),
    provider.fetchTransactions(credential, since),
  ]);
  return { accounts, transactions };
}

export async function markReconnectRequired(services: ServiceRegistry, institution: InstitutionRecord): Promise<void> {
  await services.repositories.institutions.update(institution.id, { status: 'needs_reconnect' });
  await invalidateAnalyticsCache(services.cache, institution.userId);
}

/** Pulls fresh accounts and transactions for an institution and stores them atomically. */
export async function syncInstitutionRecord(services: ServiceRegistry, institution: InstitutionRecord): Promise<void> {
  const provider = services.providers.get(institution.provider);
  let snapshot: ProviderSnapshot;
  try {
    const credential = await loadCredential(services.storage, institution.credentialRef);
    snapshot = await fetchProviderSnapshot(provider, credential);
  } catch (err) {
    if (err instanceof ProviderError && err.reauthRequired) {
      await markReconnectRequired(services, institution);
    }
    throw err;
  }

  const syncedAt = new Date().toISOString();
  await services.database.transaction(async (trx) => {
    const repositories = createRepositories(trx);
    const accountIds = await repositories.accounts.upsertMany(
      institution.userId,
      institution.id,
      snapshot.accounts,
      syncedAt,
    );
    await repositories.transactions.upsertMany(institution.userId, accountIds, snapshot.transactions);
    await repositories.institutions.update(institution.id, { status: 'connected', lastSyncedAt: syncedAt });
    await recordSnapshot(repositories, institution.userId);
  });
  await invalidateAnalyticsCache(services.cache, institution.userId);
}

export async function syncUserInstitution(
  services: ServiceRegistry,
  userId: string,
  institutionId: string,
): Promise<void> {
  const institution = await services.repositories.institutions.findForUser(userId, institutionId);
  if (!institution) throw new NotFoundError('Institution', institutionId);
  await syncInstitutionRecord(services, institution);
}
