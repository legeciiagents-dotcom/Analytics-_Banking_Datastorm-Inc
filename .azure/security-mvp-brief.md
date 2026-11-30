# Security MVP: consent, provenance and onboarding

Scope for the existing Analytics Banking app (React + Azure Functions + PostgreSQL). Design source: DataStorm drafts DS-TRU-03 (authorization gate), DS-TRU-04 (consent ledger), DS-PRV-02 (provenance events). All three are drafts, not adopted; this implements the mechanics only and makes no compliance claim. The ledger is this app's own; it must not share data, users or consent with KICK'S.

## Goals
1. Show users what is and is not collected before they sign up (welcome and trust screen, with an animated explainer under 30 seconds).
2. Record explicit, versioned, read-only consent, and write a provenance event for every consent decision.
3. Block account linking and syncing unless a current consent covers the provider and scopes (fail closed).
4. Let users withdraw consent and see what that affects.
5. Provide a verification function that proves the ledger, provenance chain and linked institutions agree.
6. Harden login: rate limiting and lockout, breached-password check, security headers.

## Data model (migration 0002)
- `consents`: id, user_id, purpose (`account_aggregation_read_only`), scopes[] (balances, transactions, net_worth, holdings), providers[], disclosure_version, disclosure_hash, granted_at, revoked_at. Rows are append-only; the only allowed update is a one-time revocation.
- `provenance_events`: id, seq, schema_version, event_type, actor, occurred_at (UTC), subject_type, subject_id, user_id, predecessor_id, digest, correction_of, details (jsonb, no raw payload), recorded_at. Append-only by trigger. `digest` = SHA-256 over the canonical event fields plus the previous digest, forming a per-user hash chain; appends take a per-user advisory lock.

## API
- `GET /api/consents/disclosure` (public): current disclosure text, version and scopes.
- `GET /api/consents`, `POST /api/consents`: list and grant (idempotent for identical active consent; older active consents are revoked as superseded).
- `DELETE /api/consents/{id}`: withdraw; reports institutions that lose coverage.
- `GET /api/consents/verify`: verification report (chain integrity, grant and revoke events present, disclosure hash bound, every linked institution covered).
- `GET /api/provenance`: the user's own recent events (receipts).
- Gate (deny by default, decision recorded as `link.authorized` or `link.denied` with reason codes): `POST /api/links/token`, `POST /api/links/exchange`, `POST /api/institutions/{id}/sync`.

## Frontend
- `/welcome`: what is collected, never collected, security commitments, explainer, Get Started and Sign In.
- Explainer: SVG and CSS, about 26 seconds, four scenes (connect safely, see everything, understand net worth, you stay in control). Pause/play and replay, captions and transcript, no sound, respects reduced motion (no autoplay, step buttons instead).
- `/consent`: lists what is allowed and what is not, requires an explicit checkbox, shows current status and a withdraw action. Users without an active consent are redirected here, except to `/connections` (so they can delete data).
- WCAG 2.2 AA throughout (keyboard, focus, contrast, live regions, labels).

## Tests
Provenance chain: seal and verify, tamper detection. Consent: grant creates a granted event, regrant is idempotent, supersede, revoke records an event. Gate: allow with valid consent; deny for none, wrong provider, insufficient scopes, outdated disclosure, revoked; denial is recorded. Verify: detects missing events and uncovered institutions. Login lockout and breached-password handling. Web: welcome, consent and redirect behaviour.

## Last feature: built-in AI assistant (Gemini)
- Model `gemini-4-argon` through the Gemini Interactions API (`@google/genai` 2.3.0 or later), called from a new `POST /api/assistant/chat` function.
- Google becomes a data recipient, so the assistant has its own consent purpose (`ai_assistant_analysis`), disclosure text naming Google, and the same fail-closed gate and provenance events. Withdrawing it stops the assistant at once.
- Requests use `store: false` (the default retains interactions at Google for 55 days). Conversation history lives in our database and is removed by "delete my data".
- Read-only tools only (accounts, transactions, spending, net worth); tool results are treated as untrusted text. Per-user rate limit. Labelled as AI, not financial advice.
- `GEMINI_API_KEY` is a `@secure()` Bicep parameter mapped to an app setting, supplied by the owner; without it the endpoint returns 503.
- Data leaves Azure to Google, so the disclosure must say what is sent (question plus the minimum figures needed) and Google's paid-tier terms should be reviewed first.

## Decisions and non-goals
- No Key Vault (this pipeline uses managed identity and app settings). DS-SEC-03 may ask for it later.
- Not in this MVP: MFA, email verification, passkeys, device risk checks, alerts, certificates and audits (DS-PRV-04+).
- Retention: provenance keeps ids, hashes and reason codes only; raw payloads never enter the ledger. Data deletion removes institutions and data but keeps consent and provenance evidence.
