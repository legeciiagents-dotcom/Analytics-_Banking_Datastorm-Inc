# Development plan: bank connections first

Founder direction: read-only bank connections are the core Phase 1 feature. No initiation, custody, payments, account or routing numbers, transfers, or money recommendations; no production provider access until pilot approval.

| Step | Deliverable | Exit evidence |
|---|---|---|
| 1. Start now | Connection Lab: permission preview, two fictional links, freshness, disconnect, and a traceable sample comparison. Separate optional Plaid Sandbox adapter. | Local consent, stale, error, and cleanup tests; real accounts cannot be entered. |
| 2. Provider sandbox | Run the sandbox smoke against one candidate once approved sandbox credentials are available. Build provider-hosted Sandbox Link, reauthentication, sync retry and revocation. No financial credentials collected by the app. | Provider-backed test institution link/read/remove; independent evidence; no live provider URL or scopes. |
| 3. Read-only data model | Institution/account ownership; normalized transactions, pending-to-posted reconciliation, missing/stale data; compare the same dates and derive figures from source rows. | Contract tests, totals reconcile, revoked or wrong identity receives no data, no stale figure called current. |
| 4. Gate and prove | Independent security, privacy, legal/name and vendor decisions. Run the 12-person prototype test. Only after all gates and approval, run the limited real-data read-only pilot. | Scope/coverage proof, informed consent, deletion/retention, kill switch, operational review and pilot criteria in the foundation docs. |

## Run the prototype
Use Node 20 or newer. No dependencies for these checks. From the repository root:
```sh
node --test tests/bank-link.test.cjs
```
Open `prototype/bank-link/Connection-Lab.html` locally. It is an offline, single-file build of the three editable UI assets beside it. Do not upload, enter, or use real financial data. Refresh clears the fictional connections. The displayed amounts are fixed fictional category deltas, not transaction syncing or reconciliation. The browser never contacts Plaid.

## Optional external sandbox smoke
Plaid is an integration candidate, not a commercial selection. The smoke exercises synthetic token creation, exchange, read-only accounts and transactions, and temporary item removal. It is separate from the local UI; it is not provider-hosted Link. Use only approved sandbox credentials via a secret manager or an untracked process environment: `PLAID_CLIENT_ID` and `PLAID_SANDBOX_SECRET`. Never place either in source, CLI history, screenshots, browser code, logs or chat. With the variables already securely loaded:
```sh
AB_PLAID_SANDBOX=1 node prototype/bank-link/smoke.cjs
```
The sandbox origin and endpoint list are hard-coded. It prints counts only. If cleanup is unconfirmed after an exchange, inspect the temporary test item in the provider dashboard. No external sandbox test was performed without credentials. The provider-hosted flow, durable consent/security implementation, and real banks are not yet implemented. See [Plaid Sandbox](https://plaid.com/docs/api/sandbox/) and [items](https://plaid.com/docs/api/items/).

To regenerate the offline file after UI edits: `node prototype/bank-link/build.cjs`.
