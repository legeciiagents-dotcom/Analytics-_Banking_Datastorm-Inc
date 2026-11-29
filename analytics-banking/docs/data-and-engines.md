# Data, provenance and engines | target design

## Core ERD

```mermaid
erDiagram
  SUBJECT ||--o{ CONSENT : grants
  CONSENT ||--o{ CONSENT_EVENT : records
  CONSENT ||--o{ CONNECTION : governs
  CONNECTION ||--o{ ACCOUNT : contains
  CONNECTION ||--o| SYNC_CHECKPOINT : resumes
  ACCOUNT ||--o{ TRANSACTION_ROW : reports
  SUBJECT ||--o{ PROVENANCE_RECORD : owns
  PROVENANCE_RECORD ||--o{ PROVENANCE_EDGE : from
  PROVENANCE_RECORD ||--o{ PROVENANCE_EDGE : to
```

[Illustrative PostgreSQL schema](../spec/phase1.postgresql.sql) covers the core entities, not a production migration or parity with the prototype SQLite. All records include tenant and subject keys; enforce authorization/RLS design with a non-owner runtime role and authenticated request context before live data. Separate provider vault, institution catalog, provenance expansion, job/outbox, rights cases and audit storage into later migrations with explicit owners. Index cursor order, provider uniqueness, owner lookup and replay; partition only once justified, by bounded date for high-volume transaction/event tables. Validate unique/FK design with the partition key and avoid cross-tenant scans. No automatic partitions now.

Retention proposals: split link attempts (short-lived), raw ingress (do not persist unless a specific authorized, time-limited need), normalized rows (consent/purpose bounded), claims/evidence (minimum), owner export (short-lived/private), and backups (approved expiry plus restore-time deletion suppression). Assign each a retention decision, erasure job, legal hold exception, backup treatment and accountable owner. Timings remain unapproved except existing local session/attempt behavior.

## Traceability requirements

**Record:** subject/tenant, derivation ID, source reference(s), source revision/coverage and observed time, consent generation, computation time, engine/model version, input digest, currency, confidence/evidence status and reason codes. **Graph:** output → versioned computation → normalized observations → authorized source; bounded immutable IDs and no cross-owner edges. **Explanation:** display material contributors and exclusions, currency, horizon, as-of date and why an estimate is partial. **Recommendation trace:** if introduced later, retain product policy/model version, approved input edges, rationale, decision status and review/override flag. Do not retain revoked private input just to preserve a graph; remove accessible derivatives and retain only approved non-sensitive audit proof.

| Engine | Phase 1 disposition; minimum contract |
|---|---|
| Cashflow | First. Posted, eligible USD inputs → versioned comparison/explanation; handle refunds, transfers, duplicate sources, stale windows and pending replacement. Withhold unsupported totals. |
| Forecast | Narrow payday what-if only, fictional first. Known obligations, ready balance and confirmed window → baseline and separate scenario; no expected funds counted before posting; distinguish paying-account shortfall from aggregate surplus. General forecasting deferred. |
| Bill prediction | Candidate detection, not confirmed obligation; classify observed/user-confirmed/unknown, then expose due date and payment type. Reject duplicated deductions. |
| Subscription detection | Gated discovery only; recurring candidates and confidence with manual confirmation, no cancellation or outreach. |
| Recommendation | Deferred personalized advice. Explanatory facts in Phase 1 only; future output includes rationale, source and possible harms, plus review gate. |
| Opportunity | Deferred; no marketplace/buyer data use. Future inputs and benefit/conflict disclosure require separate approval and consent. |
| Risk | Phase 1 freshness, coverage, ambiguity and shortfall reason codes only. No decisions about credit or eligibility. |
| Fraud | Security telemetry may surface misuse signals for internal review; no financial fraud model, definitive labeling or user scoring. |
| Financial health | Deferred; proposed score needs declared inputs, uncertainty, bias review, correction/opt-out and policy gate. No eligibility use. |
