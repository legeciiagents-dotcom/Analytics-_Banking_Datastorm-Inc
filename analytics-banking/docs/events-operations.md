# Events, operations and compliance | target design

### Event delivery and webhooks

[AsyncAPI 3.0](../spec/asyncapi.target.json) proposes connection lifecycle events and a dead-letter envelope; no deployed Kafka, external subscribers or delivery SLA. Topics have a major version and environment isolation; partition by stable internal connection ID; validate schema before publish. Event ID, type/version, occurred-at, tenant/connection ID and consent generation are required; optional correlation ID contains no data. A transactional outbox provides local write/enqueue atomicity in a future implementation. At-least-once is the target, not exactly-once: persist event-ID deduplication with consumer state, handle replay/out of order using checkpoints and current authorization, and never rehydrate a revoked source. Replay starts in an isolated environment with approved owner, bounded date/partition range, and current grants checked. Schema changes additive within version; incompatible changes get a new topic and migration plan.

Potential provider events: data ready → schedule owner-scoped pull; auth error → mark reconnect-required when verified; revoked → disable local reads and reconcile; unknown → minimize and quarantine. Inbound listener remains off. When approved, validate exact raw bytes, documented signature/key and timestamp/replay window before parsing or action; reject unknown algorithms or keys, verify with vendor test vectors, do not trust a claimed connection identity alone. Commit verified receipt/dedup record before acknowledgment. Return safe failure on invalid signatures and retryable failure when durable intake fails. Consumers use bounded exponential backoff with jitter and cap by class; no retries for permanent invalid input. Route exhausted jobs to restricted DLQ with reason, original event ID and source topic, not raw payload. Require a reviewed redrive and re-check consent generation. Outbound customer/partner webhooks are deferred.

### Observable operations

OpenTelemetry target: low-cardinality spans across API, queue, adapter, store and privacy workers; propagate opaque correlation IDs only. Metrics: latency/error distribution, saturation, sync lag and lag by outcome, coverage unknown, retries/DLQ, provider removal pending duration, drift between submitted and committed jobs, and restore outcomes. Logs: structured severity, operation, outcome and correlation ID only; prohibit bearer tokens, link URLs, raw payload, transaction fields, credentials and exact institution-account information. Alert candidate thresholds are measured and approved; define routing to owner, severity and ticket, suppression/dedup, and data-minimization checks before enabling export.

### Architecture and operations decisions

- **ADR-001 proposed:** loopback SQLite today; future privately deployed stateless API + isolated Postgres + encrypted provider vault. Private job and telemetry sinks. No public production webhook/channel or live cutover before gates.
- **ADR-002 proposed:** outbox and worker before Kafka; introduce Kafka only after measured need, with broker auth, quotas, ACLs, schema compatibility, and tested replay.
- **ADR-003 proposed:** single primary region initially, encrypted backups and a tested recovery target. Multi-region waits for residency, key custody, failover/failback tests, cost and consistency decisions. No claim of active-active.
- **Backup / DR:** assign RPO and RTO, encrypt in a physically separate failure domain approved for residence, separate backup role, verify integrity and drill restore with synthetic data. Restore must reapply current erasure/revocation state before traffic. Record actual timing and discrepancies; candidate goals are not guarantees.
- **Incident response:** intake, triage, contain, evidence preservation, affected scope, required legal/customer notification decision, recover with approval, verify and write root cause. No secrets in incident threads; explicitly track credential rotation, revoked data and unsupported claims.

### Compliance applicability and evidence

| Track | Readiness work, not a determination |
|---|---|
| SOC 2 | Define trust-services scope, inventory controls/evidence (access reviews, changes, incidents, backups), owners and operating cadence. Independent assessment required for claims. |
| GLBA | Obtain counsel’s applicability determination for entity, activity and provider relationships; if in scope map safeguards, vendor oversight, written program and incident controls. |
| PCI DSS | No PAN, CVV, payments or credential collection in Phase 1. Confirm actual payload and scope with qualified reviewer; absence of payment functionality alone is not a compliance conclusion. |
| GDPR | For any relevant processing, assess territorial scope, lawful basis, data rights, purpose limits, processor terms, retention, transfers and impact assessment; no assumption of coverage or exemption. |
| CCPA/CPRA | Assess scope and thresholds, notices/rights, sale/share and processor contract terms if applicable. No data sale/sharing in Phase 1. |

### Ecosystem boundaries

KICK’S APIs: separate identity/tenant/consent, no reuse of customer or collector data. DataStorm APIs: only dedicated purpose-bound internal contract after review. Marketplace and Value Exchange APIs: deferred, no buying/selling, funds, custody, rewards, or data grants. Require explicit approved contracts, data classification and threat model before any integration; no placeholder production endpoints.
