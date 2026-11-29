# Connection, authorization and consent | target design

## Banking adapter contract

Each adapter implements capabilities, discover institution, begin attempt, confirm/finish, list accounts, fetch transaction delta, revoke, and verify/map webhook. Normalize errors to retryable, customer action, permanent, or unknown outcome. Include data coverage, source observation time, account eligibility and currency. Store opaque provider identifiers in isolated provider storage; public consumers receive app IDs only.

| Provider | Contract evidence and mapping | Status |
|---|---|---|
| Plaid | Observed Sandbox uses Hosted Link token create, token get, public-token exchange, Item get/remove, Accounts get and Transactions Sync. Transactions sign normalizes outflow negative; preserve pending replacement and removals; provider timestamp is not necessarily a balance timestamp. Map SYNC_UPDATES_AVAILABLE to pull-needed, Item errors to reconnect/disabled review after authoritative status. Treat duplicate login as potential overlap, not same-institution proof. | Sandbox code exists; provider replay, coverage, OAuth reconnect and webhook not cleared. |
| MX | Require authorized documentation and test tenant. Qualify member/connection, accounts/transactions, refresh status and connection event parity; map only after verifying paging, time/amount semantics, signing, deletion and rate limits. | Interface candidate only; names/payloads not asserted. |
| Finicity / Mastercard Open Banking | Require approved API version, test tenant and data agreement. Qualify consumer/connection, accounts/transactions, credential or authorization renewal, refresh semantics and callbacks against the same acceptance suite. | Interface candidate only; names/payloads not asserted. |

**Institution onboarding:** candidate → Sandbox-verified → security/privacy/coverage review → approved → available → degraded/paused → retired. Require authorized terms, institution/product coverage, currency, verification of first sync, correction/removal, consent and provider purge, and explicit approval for availability changes. No credential collection in Analytics Banking UI.

**Link:** current notice + explicit acceptance → short-lived owner-scoped attempt → provider-confirmed session → single exchange → active local connection. Redirect alone is not proof. Expire/cancel before exchange; park unknown outcomes for reconciliation; reconnect in update mode against the existing connection instead of a fresh link. A token, sensitive Hosted Link URL, or provider payload must not be logged. Provider names or masks do not establish identity.

**Sync/ingestion:** check owner, active grant and revocation generation, load checkpoint, page bounded deltas, normalize/filter in-scope USD sources, validate, apply added/modified/removed plus next cursor in one commit, and re-check grant/generation in that commit. Track history coverage separately from last sync and balance freshness. Acknowledge events only after durable handling; tolerate missing/reordered signals. Disable reads and jobs at revocation, retry upstream deletion separately, retain minimized proof only. Never claim upstream removal from a local disconnect.

## Authorization matrix (default deny; proposed)

| Role | Permissions | Mandatory attributes / denial |
|---|---|---|
| Customer | institution discover; consent accept/read/revoke; owned link/sync/read; own export/erasure | Tenant + owner + current purpose/category grant; active connection; scoped auth and verified session. Export/erase step-up. No cross-user data. |
| Support | redacted status, diagnostics and permitted ticket metadata | Assigned tenant/ticket; explicit bounded authorization and expiry; no balances, transaction rows, token, consent override, or impersonation. |
| Security admin | policy controls, incident containment and audited access review | JIT privileged role, MFA, approval and audit; no casual browsing of financial data. Cannot award or silently restore consent. |
| Sync service | provider call and normalized row/cursor write | Workload identity; exact tenant, connection, purpose, active grant, environment and revocation generation. No customer export, admin permissions, or cross-environment credentials. |
| Privacy worker | handle approved rights job and provider deletion | Exact job and subject; minimized access; dual approval for exceptional actions; independent evidence only. |

Proposed OAuth scopes: `institutions:read`, `consent:read`, `consent:write`, `connections:read`, `connections:write`, `transactions:read`, `analytics:read`, `privacy:export`, `privacy:erase`; separate internal audiences/scopes for `sync:execute` and `provider:revoke`. No payment/write-at-bank scope. JWT claims: `iss, sub, aud, exp, iat, nbf, jti, tenant_id, scope`; validate JWKS and algorithm allowlist, issuer/audience/time and current authorization server-side; do not use token roles alone as ownership or permission. No account/consent data in JWT. Current local token is opaque, not this JWT.

Secrets: environment-separated vault/KMS and workload identities; least-privilege reads; encrypted provider credentials with versioned key IDs and authenticated context; not in browser, source, export, logs or events. Rotate wrapping keys with new-write/old-read migration and re-encrypt or rewrap, independently verify then retire old keys according to backup and rollback policy. Compromise path immediately disables/rotates identified credentials and reviews access; no presumed production schedule until approved.

## Consent contract

- **Consent object:** immutable ID, tenant and subject, institution/connection, notice/product version, explicit action, categories with allowed purposes, status, captured/effective/expiry/revoked times, generation and policy reference. Distinguish user grant, OAuth permission and lawful basis; none substitutes for the others.
- **Ledger:** append-only receipt events (grant/modify/expire/revoke), event/consent ID, actor class, occurred-at, generation, notice hash and reason code. No tokens, rows or names. Do not rewrite history; minimize/purge per approved policy with legal holds separately authorized.
- **Receipt:** user-visible approved categories, purposes, institution, time/window, version and revocation path. Receipt shows what happened, not a promise of downstream deletion.
- **Revocation:** commit denial and increment generation before acknowledging, invalidate pending reads/jobs, remove local rows/derived outputs under policy; track provider removal as pending or confirmed with separate evidence. A fresh grant requires a new consent; never clear revoke state by retry. Audit just enough to verify.
- **Category × purpose default:** account identifiers/type and opted-in balances → aggregation; transaction dates/categories/amounts → describe linked cash flow; optional obligations → explain estimates when confirmed. Raw authorization/account numbers, marketing/ads, cross-product exchange and training denied.
- **Legal basis:** legal owner maps jurisdiction × data category × purpose × retention independently. If applicable, document contract/consent or other basis and rights process; a grant in the app is not a legal conclusion. Export/erasure, mandatory record retention and processor instructions need verified policy.
