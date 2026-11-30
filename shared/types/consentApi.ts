import type { ConsentPurpose, ConsentScope } from './consent';
import type { ProviderId } from './entities';

export interface ConsentSummary {
  id: string;
  purpose: ConsentPurpose;
  scopes: ConsentScope[];
  providers: ProviderId[];
  disclosureVersion: string;
  disclosureHash: string;
  grantedAt: string;
  revokedAt: string | null;
}

export interface ConsentStatus {
  purpose: ConsentPurpose;
  /** True when an active consent covers every required scope on the current disclosure. */
  consented: boolean;
  /** Active consent, if any (may be on an outdated disclosure). */
  active: ConsentSummary | null;
  currentDisclosureVersion: string;
  /** Present when `consented` is false and an older consent exists. */
  reasonCodes: AccessReasonCode[];
}

export type AccessReasonCode =
  | 'NO_ACTIVE_CONSENT'
  | 'PROVIDER_NOT_COVERED'
  | 'SCOPES_INSUFFICIENT'
  | 'DISCLOSURE_OUTDATED';

export interface ConsentListResponse {
  items: ConsentSummary[];
  statuses: Record<ConsentPurpose, ConsentStatus>;
}

export interface GrantConsentResult {
  consent: ConsentSummary;
  /** False when an identical active consent already existed (idempotent replay). */
  created: boolean;
}

export interface RevokeConsentResult {
  consent: ConsentSummary;
  /** Institutions that no longer have consent coverage; syncing them is blocked until consent is granted again. */
  uncoveredInstitutionIds: string[];
}

export type ProvenanceEventType =
  | 'consent.granted'
  | 'consent.revoked'
  | 'link.authorized'
  | 'link.denied'
  | 'sync.authorized'
  | 'sync.denied'
  | 'assistant.authorized'
  | 'assistant.denied';

export interface ProvenanceEventSummary {
  id: string;
  eventType: ProvenanceEventType;
  occurredAt: string;
  subjectType: string;
  subjectId: string;
  predecessorId: string | null;
  digest: string;
  details: Record<string, unknown>;
}

export interface VerificationCheck {
  id: string;
  passed: boolean;
  detail: string;
}

export interface VerificationReport {
  ok: boolean;
  checkedAt: string;
  eventCount: number;
  headDigest: string | null;
  checks: VerificationCheck[];
}
