# Phase 1 read-only backend workflow

This development backend exercises the full consent-to-deletion path with shipped fictional data. It uses Node 24+ and embedded SQLite; no packages, real financial data, bank credentials, provider tokens, telemetry, or production host. The provider smoke tool from !2 remains separate. An opt-in [Plaid Hosted Link Sandbox](plaid-hosted-sandbox.md) mode now exposes its own routes on the same loopback API and keeps provider state separate from the fictional fixture. The offline Connection Lab HTML remains a separate research mockup. Nobody should point a real institution or production application at this service.

## Run
From the repository root (PowerShell or bash):
```sh
node backend/run-workflow.cjs
node --test tests/backend-workflow.test.cjs tests/bank-link.test.cjs
```
The runner starts a local ephemeral API on 127.0.0.1, creates two fictional links with consent, syncs data, derives the cash-flow change, disconnects one source, verifies the remaining source in the privacy export, then deletes its profile. It prints only a synthetic summary, never the session token or transaction rows.

For manual local API development in PowerShell:
```powershell
$env:AB_BACKEND_MODE = "fixture"
node backend/server.cjs
```
Bash: `AB_BACKEND_MODE=fixture node backend/server.cjs`. The CLI-only API binds to 127.0.0.1:4312; browser-origin requests are rejected. No proxy or public hosting. In-memory storage is the default. Optionally set `AB_FIXTURE_DB` to a new private, ignored SQLite path to exercise restart behavior. Store only fictional records. Do not point this at an existing database. Requests with JSON require `Content-Type: application/json`; authenticated requests use the issued bearer. Keep it local, out of shell history and logs. This local test identity is not an app user login.

| Route | Purpose |
|---|---|
| GET /health | Fixture-only mode and no-money-movement indicator |
| POST /v1/sessions | Empty JSON creates an isolated 8-hour local test identity |
| GET /v1/institutions, GET /v1/consent-notice | Fictional institutions and current read-only disclosure |
| POST /v1/consents | Exact institution, notice version, explicit acceptance; return receipt |
| GET /v1/consents, DELETE /v1/consents/:id | List receipts or revoke; revoked data is removed and the old receipt cannot be reused |
| POST /v1/connections, GET /v1/connections | Link via a receipt owned by the session; list active links and source status |
| POST /v1/connections/:id/sync | Local fixture snapshot, with replay-safe replacement and a pending-to-posted example |
| GET /v1/connections/:id/accounts or /transactions | Owner-only reads; status and data-through date accompany rows |
| GET /v1/cash-flow | Compare equal periods using integer cents and transaction-level evidence, or explain why unavailable |
| DELETE /v1/connections/:id | Disconnect, remove synchronized rows, and revoke the receipt |
| GET /v1/privacy/export, DELETE /v1/privacy/data | Export this fixture profile or delete it and invalidate the session |

This comparison excludes pending rows and well-formed fixture-marked internal transfer pairs. Unpaired transfer records, unsynced or stale connections stop comparison rather than suggesting completeness. This is a deterministic fixture, not an algorithm that classifies arbitrary real-bank transfers. Scope is the linked institutions, never a claim to cover everything. No endpoint or capability moves money.

## Boundary before integrating
Replace throwaway local identities with application auth, define tenant isolation and encryption/key management, and keep signed consent state versioned and auditable. Next verify the separate Hosted Link flow with approved Sandbox credentials only. Validate pagination, reconnect, freshness, cancellation, provider revocation and retry against Sandbox itself; verified webhooks and production job/recovery semantics remain deferred. Validate those with two identities and independent review before considering a live-data pilot. Local SQLite `secure_delete` is not proof of production-grade deletion from backups or provider systems. The existing [security gates](security.md) remain mandatory; this PR does not clear them.
