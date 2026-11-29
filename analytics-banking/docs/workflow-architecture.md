# Workflow architecture: financial intelligence first

**Product vision:** Analytics Banking™ is a financial operating system, banking intelligence layer, personal CFO and wealth analytics engine above existing institutions, not another bank. The long-term unified experience spans checking, savings, credit cards, loans, investments, crypto assets and digital wallets. The current Phase 1 boundary is U.S. personal checking, savings and credit-card activity in USD, subject to verified provider coverage. The other asset classes, geographies and business entities are not supported in Phase 1. The name is internal pending review.

The [six product layers](product-layers.md) distinguish enduring product architecture from release scope. Phase 1 only delivers a narrow read-only slice of Layers 1–3.

## Phase 1: Observe → Analyze → Explain

```text
User in read-only dashboard / private prototype
  → choose accounts, purpose and scope → consent receipt
  → provider-hosted linking to a test institution
  → backend verifies completion and binds provider Item to owner and receipt
  → encrypted token vault → read-only sync → normalized transaction store
  → freshness + comparable coverage + reconciliation checks
  → evidence-backed dashboard (or explicit withheld/unavailable state)
  → owner can reconnect, disconnect, export or request deletion
```

The fixture track is runnable end to end. The Sandbox track has mocked Hosted Link, same-Item reconnect, USD transaction sync with atomic cursor, and disconnect with durable provider-removal retry. Actual provider test, provider-backed cash-flow comparison, full Sandbox account lifecycle/export/deletion and pilot security are not demonstrated. See the [backend](backend-workflow.md) and [Sandbox runbook](plaid-hosted-sandbox.md).

### Boundaries and acceptance

- Client never handles institution credentials or provider secrets. Back end checks owner, consent and scope before any read, write of provider data, export, or administrative action. Reject expired or mismatched links and enforce tenant isolation on both request and job paths.
- Track attempted connection, pending history, fresh/stale, reauthentication required and revoked separately. Pending history, missing sources and mismatched coverage are not zeros. Annotate source, dates and included accounts; don't combine unsupported balances or currencies. Historical internal transfers may be matched to avoid double counting, but not initiated.
- On disconnect immediately deny local reads and sync, clear the disconnected rows and prevent background jobs from repopulating them. Keep provider cleanup status separate from local access. Demonstrate that reconnect respects active consent, and distinguish export/deletion fulfillment from a request receipt.
- Release gate: exact build and dated evidence of two-user isolation, least privilege, no transfer capability, consent and revocation, minimized logs, credential rotation, restore and incident response. Independent Security/Privacy review and founder approval are required before any real-data pilot. [Full security gates](security.md).

## Later, non-executable design: Observe → Analyze → Recommend → Execute → Verify

```text
Read-only analytics → future transfer product (separate environment and identity)
  → choose verified source + destination and show amount, fees, timing and limits
  → impact / risk assessment → recommendation only, not authorization
  → explicit approval + step-up verification + final policy check
  → provider submission with an idempotency key → provider acknowledgements
  → settlement reconciliation / returns / exceptions
  → status evidence → refresh observed analytics through the read-only path
```

Candidate future modes: manual, scheduled, goal-based, auto-rebalancing and business treasury (operating, payroll, tax and reserve). Start future evaluation with a manually authorized domestic same-owner use case; third-party, scheduled and autonomous movement would be separate decisions. No “safe to transfer” guarantee or AI authority to approve or execute. Re-check authorization, source, destination and limits at execution. Do not equate provider acceptance or a balance change with settlement. Model unknown, rejected, returned and disputed outcomes; pause ambiguous retries, reconcile against independent provider/settlement records and assign a manual exception owner. Possible rails are ACH, RTP, FedNow and wire; no partner or rail is selected.

**Hard Phase 1 boundary:** no transfer controls (including hidden ones), initiation endpoints, payment scopes, rails, payees, custody, account issuance, personalized transfer advice or payment credentials. A later approval is not a feature-flag flip: use a separate service identity, datastore, credential boundary and tested kill switch; define who controls funds and owns exceptions before any build for execution. See [licensing map](licensing-map.md).
