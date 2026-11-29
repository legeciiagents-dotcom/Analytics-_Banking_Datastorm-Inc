import { randomUUID } from 'node:crypto';
import type { Institution, ProviderId } from '../../../../shared/types/entities';
import { NotFoundError } from '../../errors/errorTypes';
import { getLogger } from '../../utils/logger';
import { createRepositories } from '../repositories';
import type { ServiceRegistry } from '../registry';
import { invalidateAnalyticsCache, recordSnapshot } from './analytics';
import { credentialBlobName, removeCredential, storeCredential } from './credentials';
import { fetchProviderSnapshot } from './sync';

const logger = getLogger('linking');

async function removeCredentialQuietly(services: ServiceRegistry, ref: string): Promise<void> {
  try {
    await removeCredential(services.storage, ref);
  } catch (err) {
    logger.warn({ err, ref }, 'Could not delete provider credential blob');
  }
}

/** Exchanges the public token, pulls the first snapshot and creates institution + accounts + transactions atomically. */
export async function linkInstitution(
  services: ServiceRegistry,
  userId: string,
  providerId: ProviderId,
  publicToken: string,
): Promise<Institution> {
  const provider = services.providers.get(providerId);
  const exchange = await provider.exchangePublicToken(publicToken);
  const snapshot = await fetchProviderSnapshot(provider, exchange.credential);

  const institutionId = randomUUID();
  const credentialRef = credentialBlobName(userId, institutionId);
  const syncedAt = new Date().toISOString();

  await storeCredential(services.storage, credentialRef, exchange.credential);
  try {
    await services.database.transaction(async (trx) => {
      const repositories = createRepositories(trx);
      await repositories.institutions.create({
        id: institutionId,
        userId,
        provider: providerId,
        providerItemId: exchange.providerItemId,
        name: exchange.institutionName,
        status: 'connected',
        credentialRef,
        lastSyncedAt: syncedAt,
      });
      const accountIds = await repositories.accounts.upsertMany(userId, institutionId, snapshot.accounts, syncedAt);
      await repositories.transactions.upsertMany(userId, accountIds, snapshot.transactions);
      await recordSnapshot(repositories, userId);
    });
  } catch (err) {
    await removeCredentialQuietly(services, credentialRef);
    throw err;
  }
  await invalidateAnalyticsCache(services.cache, userId);

  return {
    id: institutionId,
    name: exchange.institutionName,
    provider: providerId,
    accountCount: snapshot.accounts.length,
    lastSyncedAt: syncedAt,
    status: 'connected',
  };
}

/** Deletes the institution (accounts and transactions cascade) and its stored credential. */
export async function unlinkInstitution(services: ServiceRegistry, userId: string, institutionId: string): Promise<void> {
  const institution = await services.repositories.institutions.findForUser(userId, institutionId);
  if (!institution) throw new NotFoundError('Institution', institutionId);

  await services.database.transaction(async (trx) => {
    await createRepositories(trx).institutions.deleteForUser(userId, institutionId);
  });
  await removeCredentialQuietly(services, institution.credentialRef);
  await invalidateAnalyticsCache(services.cache, userId);
}

/** Removes every institution, account, transaction, snapshot and credential belonging to the user. */
export async function deleteUserData(services: ServiceRegistry, userId: string): Promise<void> {
  const refs = await services.repositories.institutions.listCredentialRefs(userId);
  await services.database.transaction(async (trx) => {
    const repositories = createRepositories(trx);
    await repositories.institutions.deleteAllForUser(userId);
    await repositories.analytics.deleteAllForUser(userId);
  });
  await Promise.all(refs.map((ref) => removeCredentialQuietly(services, ref)));
  await invalidateAnalyticsCache(services.cache, userId);
}
