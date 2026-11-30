import { randomUUID } from 'node:crypto';
import {
  ASSISTANT_PURPOSE,
  CONSENT_PURPOSE,
  REQUIRED_LINK_SCOPES,
  getDisclosure,
  type ConsentPurpose,
  type ConsentScope,
} from '../../../../shared/types/consent';
import {
  type AccessReasonCode,
  type ConsentStatus,
  type ConsentSummary,
  type ProvenanceEventSummary,
  type VerificationCheck,
  type VerificationReport,
} from '../../../../shared/types/consentApi';
import { PROVIDER_IDS, type ProviderId } from '../../../../shared/types/entities';
import { ConflictError, NotFoundError } from '../../errors/errorTypes';
import { canonicalJson, sha256Hex } from '../../utils/canonicalJson';
import type { ConsentRecord, ConsentStore } from '../repositories/ConsentRepository';
import type { ProvenanceStore } from '../repositories/ProvenanceRepository';
import type { ProvenanceEvent } from './provenance';
import { verifyChain } from './provenance';

/** Stores bound to one transaction, so a consent change and its provenance event commit together. */
export interface LedgerTx {
  consents: ConsentStore;
  provenance: ProvenanceStore;
}

export type AccessOperation = 'link' | 'sync' | 'assistant';

export interface AccessNeed {
  purpose: ConsentPurpose;
  provider?: ProviderId;
  scopes?: readonly ConsentScope[];
}

export type AccessDecision =
  | { allowed: true; consent: ConsentRecord }
  | { allowed: false; reasonCodes: AccessReasonCode[] };

export function disclosureHash(purpose: ConsentPurpose): string {
  return sha256Hex(canonicalJson(getDisclosure(purpose)));
}

export function requiredScopes(purpose: ConsentPurpose): readonly ConsentScope[] {
  return purpose === CONSENT_PURPOSE ? REQUIRED_LINK_SCOPES : [];
}

export function toConsentSummary(record: ConsentRecord): ConsentSummary {
  return {
    id: record.id,
    purpose: record.purpose,
    scopes: record.scopes,
    providers: record.providers,
    disclosureVersion: record.disclosureVersion,
    disclosureHash: record.disclosureHash,
    grantedAt: record.grantedAt,
    revokedAt: record.revokedAt,
  };
}

export function toEventSummary(event: ProvenanceEvent): ProvenanceEventSummary {
  return {
    id: event.id,
    eventType: event.eventType,
    occurredAt: event.occurredAt,
    subjectType: event.subjectType,
    subjectId: event.subjectId,
    predecessorId: event.predecessorId,
    digest: event.digest,
    details: event.details,
  };
}

/** Pure decision: deny unless the active consent is current and covers the provider and scopes. */
export function evaluateAccess(active: ConsentRecord | null, need: AccessNeed): AccessDecision {
  if (!active) return { allowed: false, reasonCodes: ['NO_ACTIVE_CONSENT'] };
  const reasonCodes: AccessReasonCode[] = [];
  if (active.disclosureVersion !== getDisclosure(need.purpose).version) reasonCodes.push('DISCLOSURE_OUTDATED');
  if (need.provider && !active.providers.includes(need.provider)) reasonCodes.push('PROVIDER_NOT_COVERED');
  const wanted = need.scopes ?? requiredScopes(need.purpose);
  if (!wanted.every((scope) => active.scopes.includes(scope))) reasonCodes.push('SCOPES_INSUFFICIENT');
  return reasonCodes.length === 0 ? { allowed: true, consent: active } : { allowed: false, reasonCodes };
}

export function buildStatus(purpose: ConsentPurpose, active: ConsentRecord | null): ConsentStatus {
  const decision = evaluateAccess(active, { purpose });
  return {
    purpose,
    consented: decision.allowed,
    active: active ? toConsentSummary(active) : null,
    currentDisclosureVersion: getDisclosure(purpose).version,
    reasonCodes: decision.allowed ? [] : decision.reasonCodes,
  };
}

/** Evaluates and records the decision in one step. Callers throw on `allowed: false` after commit. */
export async function authorizeAccess(
  tx: LedgerTx,
  userId: string,
  operation: AccessOperation,
  need: AccessNeed,
): Promise<AccessDecision> {
  const decision = evaluateAccess(await tx.consents.findActive(userId, need.purpose), need);
  await tx.provenance.append({
    eventType: `${operation}.${decision.allowed ? 'authorized' : 'denied'}`,
    actor: 'system',
    subjectType: need.provider ? 'provider' : 'purpose',
    subjectId: need.provider ?? need.purpose,
    userId,
    details: decision.allowed
      ? { consentId: decision.consent.id, disclosureVersion: decision.consent.disclosureVersion }
      : { reasonCodes: decision.reasonCodes },
  } as Parameters<ProvenanceStore['append']>[0]);
  return decision;
}

export interface GrantInput {
  purpose: ConsentPurpose;
  disclosureVersion: string;
  scopes: readonly ConsentScope[];
  providers?: readonly ProviderId[];
}

const sorted = <T extends string>(values: readonly T[]): T[] => [...new Set(values)].sort();
const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((v, i) => v === b[i]);

export async function grantConsent(
  tx: LedgerTx,
  userId: string,
  input: GrantInput,
): Promise<{ consent: ConsentRecord; created: boolean }> {
  const disclosure = getDisclosure(input.purpose);
  if (input.disclosureVersion !== disclosure.version) {
    throw new ConflictError('The consent text has changed; review the latest version and try again');
  }
  const scopes = sorted(input.scopes);
  const providers =
    input.purpose === ASSISTANT_PURPOSE ? [] : sorted(input.providers?.length ? input.providers : PROVIDER_IDS);

  const active = await tx.consents.findActive(userId, input.purpose);
  if (
    active &&
    active.disclosureVersion === disclosure.version &&
    sameSet(sorted(active.scopes), scopes) &&
    sameSet(sorted(active.providers), providers)
  ) {
    return { consent: active, created: false };
  }

  const id = randomUUID();
  if (active) {
    await tx.consents.revoke(userId, active.id);
    await tx.provenance.append({
      eventType: 'consent.revoked',
      actor: `user:${userId}`,
      subjectType: 'consent',
      subjectId: active.id,
      userId,
      details: { reason: 'superseded', supersededBy: id, purpose: active.purpose },
    });
  }
  const hash = disclosureHash(input.purpose);
  const consent = await tx.consents.create({
    id,
    userId,
    purpose: input.purpose,
    scopes,
    providers,
    disclosureVersion: disclosure.version,
    disclosureHash: hash,
  });
  await tx.provenance.append({
    eventType: 'consent.granted',
    actor: `user:${userId}`,
    subjectType: 'consent',
    subjectId: id,
    userId,
    details: { purpose: input.purpose, scopes, providers, disclosureVersion: disclosure.version, disclosureHash: hash },
  });
  return { consent, created: true };
}

export async function revokeConsent(tx: LedgerTx, userId: string, consentId: string): Promise<ConsentRecord> {
  const existing = await tx.consents.findForUser(userId, consentId);
  if (!existing) throw new NotFoundError('Consent', consentId);
  if (existing.revokedAt) return existing;
  const revoked = (await tx.consents.revoke(userId, consentId)) ?? existing;
  await tx.provenance.append({
    eventType: 'consent.revoked',
    actor: `user:${userId}`,
    subjectType: 'consent',
    subjectId: consentId,
    userId,
    details: { reason: 'user_withdrawal', purpose: existing.purpose },
  });
  return revoked;
}

export interface LinkedInstitution {
  id: string;
  provider: ProviderId;
}

/** Institutions whose provider is not covered by the given active aggregation consent. */
export function uncoveredInstitutions(
  institutions: readonly LinkedInstitution[],
  active: ConsentRecord | null,
): LinkedInstitution[] {
  return institutions.filter(
    (institution) => !evaluateAccess(active, { purpose: CONSENT_PURPOSE, provider: institution.provider }).allowed,
  );
}

/** Cross-checks the ledger, the provenance chain and linked institutions. */
export async function verifyLedger(
  tx: LedgerTx,
  userId: string,
  institutions: readonly LinkedInstitution[],
  now: () => Date = () => new Date(),
): Promise<VerificationReport> {
  const [chainEvents, consents] = await Promise.all([tx.provenance.listChain(userId), tx.consents.listForUser(userId)]);
  const chain = verifyChain(chainEvents);
  const checks: VerificationCheck[] = [
    {
      id: 'chain_integrity',
      passed: chain.ok,
      detail: chain.ok ? `${chainEvents.length} events link and hash correctly` : chain.problems.join('; '),
    },
  ];

  const grants = new Map(chainEvents.filter((e) => e.eventType === 'consent.granted').map((e) => [e.subjectId, e]));
  const revocations = new Set(chainEvents.filter((e) => e.eventType === 'consent.revoked').map((e) => e.subjectId));

  const ungranted = consents.filter((c) => {
    const grant = grants.get(c.id);
    return !grant || grant.details.disclosureHash !== c.disclosureHash;
  });
  checks.push({
    id: 'grants_recorded',
    passed: ungranted.length === 0,
    detail:
      ungranted.length === 0
        ? 'Every consent has a matching grant event bound to its disclosure text'
        : `Consents missing a matching grant event: ${ungranted.map((c) => c.id).join(', ')}`,
  });

  const consentById = new Map(consents.map((c) => [c.id, c]));
  const revocationGaps = [
    ...consents.filter((c) => c.revokedAt && !revocations.has(c.id)).map((c) => c.id),
    ...[...revocations].filter((id) => !consentById.get(id)?.revokedAt),
  ];
  checks.push({
    id: 'revocations_recorded',
    passed: revocationGaps.length === 0,
    detail:
      revocationGaps.length === 0
        ? 'Every withdrawal has a matching event and nothing is withdrawn without one'
        : `Inconsistent revocations: ${revocationGaps.join(', ')}`,
  });

  const active = consents.find((c) => c.purpose === CONSENT_PURPOSE && !c.revokedAt) ?? null;
  const uncovered = uncoveredInstitutions(institutions, active);
  checks.push({
    id: 'institutions_covered',
    passed: uncovered.length === 0,
    detail:
      uncovered.length === 0
        ? 'Every connected institution is covered by an active consent'
        : `Institutions without active consent coverage: ${uncovered.map((i) => i.id).join(', ')}`,
  });

  return {
    ok: checks.every((check) => check.passed),
    checkedAt: now().toISOString(),
    eventCount: chainEvents.length,
    headDigest: chain.headDigest,
    checks,
  };
}
