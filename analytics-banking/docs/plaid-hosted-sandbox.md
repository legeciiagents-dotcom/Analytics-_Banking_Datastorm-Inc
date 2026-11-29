# Phase 1: Plaid Hosted Link, Sandbox only

This development path adds Hosted Link to the loopback API without replacing the offline fixture. Production, real accounts, account/routing-number access, Auth, Transfer, payment initiation, delivery via SMS/email, and public webhooks are not enabled. The provider has not been selected commercially. Running mock tests does not establish provider interoperability.

## Operator setup
Use Node 24+, an approved Plaid Sandbox team and Sandbox secret, and a trusted local development machine. Pass secrets through your approved secret manager using direct environment variables or the corresponding `*_FILE` paths, never both. See the [configuration guide](configuration.md). Do not paste values in chat or store them in GitLab files, shell history, or logs. Required configuration:

- `AB_BACKEND_MODE=plaid-sandbox`
- `PLAID_CLIENT_ID`, `PLAID_SANDBOX_SECRET`
- `AB_FIXTURE_DB`: dedicated untracked SQLite path for local session identities.
- `AB_SANDBOX_VAULT_DB`: different untracked SQLite path for local Hosted Link state.
- `AB_SANDBOX_VAULT_KEY`: a random 32-byte AES key, hex encoded; securely retain it to reopen the same vault.

Run `node backend/server.cjs`. Use only the local origin `http://127.0.0.1:4312` and one process per vault; no forwarding or deployment. CLI requests use JSON and a local Authorization bearer from `POST /v1/sessions`. The backend rejects browser-origin API calls; open only the returned Plaid-hosted URL in the browser. This Sandbox-only URL is short-lived and sensitive; do not forward or log it.

## Acceptance checklist
1. Read the notice (`GET /v1/sandbox/notice`). Explicitly accept it (`POST /v1/sandbox/attempts`, JSON `{"noticeVersion":"plaid-sandbox-transactions-v1","accepted":true}`); use the returned URL with an approved **synthetic** Sandbox institution and synthetic credentials only. Confirm that exiting or redirecting does not create a local connection.
2. Call `POST /v1/sandbox/attempts/:id/finish` with `{}` after returning to the CLI. The server confirms the matching session through Plaid, exchanges exactly one new Sandbox token and returns only local identifiers. No browser callback is proof; no token is returned via a local API. If the state is unconfirmed, do not claim the link succeeded.
3. `POST /v1/sandbox/connections/:id/sync` with `{}`; then `GET /v1/sandbox/connections/:id`. Validate allowed account types, visible freshness, correct USD amounts, pending replacement, corrections/removals, and a second synthetic institution. Unverified freshness is labeled. If the first sync reports `history_pending`, Plaid has not prepared transaction history yet. Wait briefly and retry sync; do not treat it as a zero balance or an up-to-date empty history. Sandbox rows are not mixed with the fixture cash-flow endpoint; real-provider analytics is outside this slice.
4. Force reauthentication on a Sandbox test Item. Begin a new attempt with the same notice and `connectionId`. Confirm data is unavailable while reauthorizing. Finish only from provider session evidence and a healthy response for the same Item. Confirm no second exchange and resync. The exact reconnect evidence is still unverified outside mocked responses.
5. `DELETE /v1/sandbox/connections/:id`: local reads and exports stop immediately. A 202 means provider removal is pending; retry the same DELETE after resolving the provider error. Expect a 200 and `providerRemoval: "confirmed"` when the provider returns removal evidence. Confirm deletion of the local profile only after all provider connections are removed and attempts closed.
6. `GET /v1/sandbox/attempts` lists safe status; `DELETE /v1/sandbox/attempts/:id` cancels locally before exchange. If the server stops during exchange, do not blindly retry: inspect the Sandbox dashboard to reconcile whether an Item was issued. Ambiguous exchange blocks local profile deletion. Escalate to the operator before discarding any vault or key. No automated recovery paths pretend the provider removed an Item.
7. If a local session expires before cleanup, stop the API and use `node backend/hosted/recovery.cjs list`, then `node backend/hosted/recovery.cjs disconnect <local-ID>`. This tool prints no provider credentials or identifiers. A downstream failure leaves the removal pending.

Local vault records are encrypted and transaction updates plus cursor are committed together. One in-process worker is assumed. Not production session/auth infrastructure, key rotation, monitored revocation jobs, or a public data launch. No actual OAuth institution or reconnect has been exercised yet. [Plaid Hosted Link](https://plaid.com/docs/link/hosted-link/) · [Update mode](https://plaid.com/docs/link/update-mode/) · [Transactions Sync](https://plaid.com/docs/api/products/transactions/)
