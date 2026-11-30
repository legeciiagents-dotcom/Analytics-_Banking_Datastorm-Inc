import { randomUUID } from 'node:crypto';
import type { ProvenanceEventType } from '../../../../shared/types/consentApi';
import { canonicalJson, sha256Hex } from '../../utils/canonicalJson';

export const PROVENANCE_SCHEMA_VERSION = '1';

export interface ProvenanceEvent {
  id: string;
  schemaVersion: string;
  eventType: ProvenanceEventType;
  /** `user:<id>` or `system`. */
  actor: string;
  occurredAt: string;
  subjectType: string;
  subjectId: string;
  userId: string;
  predecessorId: string | null;
  digest: string;
  correctionOf: string | null;
  /** Ids, hashes and reason codes only. Raw provider payloads never enter the ledger. */
  details: Record<string, unknown>;
}

export interface NewProvenanceEvent {
  eventType: ProvenanceEventType;
  actor: string;
  subjectType: string;
  subjectId: string;
  userId: string;
  correctionOf?: string | null;
  details?: Record<string, unknown>;
}

/** Everything except the digest itself, folded with the predecessor's digest into the hash chain. */
export function computeDigest(event: Omit<ProvenanceEvent, 'digest'>, predecessorDigest: string | null): string {
  return sha256Hex(
    canonicalJson([
      event.schemaVersion,
      event.id,
      event.eventType,
      event.actor,
      event.occurredAt,
      event.subjectType,
      event.subjectId,
      event.userId,
      event.predecessorId,
      predecessorDigest,
      event.correctionOf,
      event.details,
    ]),
  );
}

/** Builds the next event in a user's chain. `predecessor` is that user's latest event, or null. */
export function sealEvent(
  input: NewProvenanceEvent,
  predecessor: ProvenanceEvent | null,
  now: () => Date = () => new Date(),
): ProvenanceEvent {
  const unsealed: Omit<ProvenanceEvent, 'digest'> = {
    id: randomUUID(),
    schemaVersion: PROVENANCE_SCHEMA_VERSION,
    eventType: input.eventType,
    actor: input.actor,
    occurredAt: now().toISOString(),
    subjectType: input.subjectType,
    subjectId: input.subjectId,
    userId: input.userId,
    predecessorId: predecessor?.id ?? null,
    correctionOf: input.correctionOf ?? null,
    details: input.details ?? {},
  };
  return { ...unsealed, digest: computeDigest(unsealed, predecessor?.digest ?? null) };
}

export interface ChainVerification {
  ok: boolean;
  problems: string[];
  headDigest: string | null;
}

/** Recomputes every digest and checks linkage. Events must be ordered oldest first. */
export function verifyChain(events: readonly ProvenanceEvent[]): ChainVerification {
  const problems: string[] = [];
  let previous: ProvenanceEvent | null = null;
  const seen = new Set<string>();
  for (const event of events) {
    if (seen.has(event.id)) problems.push(`Duplicate event id ${event.id}`);
    seen.add(event.id);
    if ((event.predecessorId ?? null) !== (previous?.id ?? null)) {
      problems.push(`Event ${event.id} does not link to the preceding event`);
    }
    const { digest, ...rest } = event;
    if (computeDigest(rest, previous?.digest ?? null) !== digest) {
      problems.push(`Event ${event.id} digest does not match its contents`);
    }
    previous = event;
  }
  return { ok: problems.length === 0, problems, headDigest: previous?.digest ?? null };
}
