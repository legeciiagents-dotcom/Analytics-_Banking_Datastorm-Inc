import type { IBlobStorageService } from '../interfaces/IBlobStorageService';

export const CREDENTIAL_CONTAINER = 'provider-credentials';

export function credentialBlobName(userId: string, institutionId: string): string {
  return `${userId}/${institutionId}.json`;
}

/** Provider credentials live only in this private blob container; never in the database, logs or responses. */
export async function storeCredential(storage: IBlobStorageService, ref: string, credential: string): Promise<void> {
  await storage.upload(CREDENTIAL_CONTAINER, ref, Buffer.from(JSON.stringify({ credential })), 'application/json');
}

export async function loadCredential(storage: IBlobStorageService, ref: string): Promise<string> {
  const parsed: unknown = JSON.parse((await storage.download(CREDENTIAL_CONTAINER, ref)).toString('utf8'));
  const credential = (parsed as { credential?: unknown }).credential;
  if (typeof credential !== 'string') throw new Error('Stored provider credential is malformed');
  return credential;
}

export async function removeCredential(storage: IBlobStorageService, ref: string): Promise<void> {
  await storage.delete(CREDENTIAL_CONTAINER, ref);
}
