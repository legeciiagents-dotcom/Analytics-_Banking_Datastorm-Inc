# Analytics Banking™

**DataStorm Inc. · Private development project · Phase 1: read-only bank connections**

Analytics Banking is a financial intelligence platform, not a bank. The long-term idea is a financial operating system: connect accounts you already have, see what changed across them, and understand the evidence behind each number. Think of it as a personal CFO that explains the picture, not a replacement for your bank and not a system that acts on your money.

The first product question is narrower: **What’s left before payday, and why?** Start with a fictional example. Then, in the intended Phase 1 experience, connect one eligible checking account with clear consent. Add a second account only if it adds information the first one cannot provide, such as a credit-card bill or another cash source. Show the accounts included, the dates covered and what’s missing before showing a number. Use **Estimated cash left**, not “Safe to spend.” If the inputs cannot support an estimate, say so instead of guessing.

## What is available now

**Status snapshot: 2026-11-29.** The default branch, `master`, contains the original Express starter and four platform design files. The starter is not the banking API. The functional Phase 1 work is in a stack of **open draft merge requests**, not on the default branch. The [combined development snapshot](https://gitlab.com/datastorm-inc-group/analytics-banking/-/tree/75b405b4f676b97584887d86d5eacd5997222dd8) includes the drafts through !9. **No live bank connections, public API, deployed banking dashboard, or money movement are available.**

| Workstream | What the drafts contain | What the evidence does not establish |
|---|---|---|
| [Foundation !1](https://gitlab.com/datastorm-inc-group/analytics-banking/-/merge_requests/1) and [Connection Lab !2](https://gitlab.com/datastorm-inc-group/analytics-banking/-/merge_requests/2) | Scope, governance, security and validation gates; an offline bank-link walkthrough using fictional accounts and an opt-in Sandbox smoke tool. | The last pipelines on !1 and !2 were failed. Later green checks do not turn these individual drafts green or prove a live integration. |
| [Local backend !3](https://gitlab.com/datastorm-inc-group/analytics-banking/-/merge_requests/3) | Loopback Node/SQLite API. A test identity creates scoped consent, links and syncs two fictional institutions, compares cash flow, disconnects a source, exports remaining data and deletes the local profile. | Local fixture sessions are not production authentication; fictional records are not bank data. |
| [Plaid Hosted Link !4](https://gitlab.com/datastorm-inc-group/analytics-banking/-/merge_requests/4) | Opt-in Sandbox adapter with a separate encrypted local vault, Hosted Link confirmation, transaction sync and cursor handling, reconnect, and provider-removal retry. | Verified against mocks, not approved test institutions. A link is not proof that history is ready. A local disconnect is not proof of provider removal. |
| [Workflow and dashboard !5](https://gitlab.com/datastorm-inc-group/analytics-banking/-/merge_requests/5), [product profile !6](https://gitlab.com/datastorm-inc-group/analytics-banking/-/merge_requests/6) and [payday demo !7](https://gitlab.com/datastorm-inc-group/analytics-banking/-/merge_requests/7) | Workflow architecture, licensing questions, executive release gates, and a downloadable payday walkthrough with a facilitator scorecard. | The payday screen is fictional. There is no verified provider-backed consumer dashboard, completed usability study, or live-data pilot. |
| [Technical contracts !8](https://gitlab.com/datastorm-inc-group/analytics-banking/-/merge_requests/8) | Development OpenAPI for 25 local operations, plus proposed security, consent, provider, provenance, engine, event, observability, compliance and operations specifications. Includes target AsyncAPI and illustrative PostgreSQL DDL. | Target contracts are not public endpoints. No deployment of a broker, PostgreSQL schema or production controls, and no provider selection or compliance sign-off. |
| [Project cleanup and configuration !9](https://gitlab.com/datastorm-inc-group/analytics-banking/-/merge_requests/9) | One development entry point, no external npm dependencies, and file-based or direct Sandbox credentials. Removed redundant Express, Docker and Gitpod scaffolding **in the draft branch**. | 30 tests and the [branch pipeline](https://gitlab.com/datastorm-inc-group/analytics-banking/-/pipelines/3127699684) passed. File loading used synthetic values; no stored GitLab variables changed and no Plaid request was made in that verification. |

## Try the development snapshot

**No bank account or credentials needed.** Download [the Connection Lab](https://gitlab.com/datastorm-inc-group/analytics-banking/-/blob/75b405b4f676b97584887d86d5eacd5997222dd8/prototype/bank-link/Connection-Lab.html) or [the payday walkthrough](https://gitlab.com/datastorm-inc-group/analytics-banking/-/blob/75b405b4f676b97584887d86d5eacd5997222dd8/demo/payday/index.html), then open the file locally. The payday example distinguishes the starting estimate, an upcoming credit-card minimum and an optional purchase. Use the [facilitator scorecard](https://gitlab.com/datastorm-inc-group/analytics-banking/-/blob/75b405b4f676b97584887d86d5eacd5997222dd8/demo/payday/FACILITATOR.md) to see whether someone can explain what changed within a minute, without mistaking an estimate for a balance guarantee. The demos use fictional data and do not connect to banks.

For developers, check out the [combined snapshot](https://gitlab.com/datastorm-inc-group/analytics-banking/-/tree/75b405b4f676b97584887d86d5eacd5997222dd8) (these commands are **not** for `master`). Use Node.js 24 or newer:

```sh
npm test
npm run workflow
AB_BACKEND_MODE=fixture npm start
```

In PowerShell, set `$env:AB_BACKEND_MODE = "fixture"` before running `npm start`. The fixture API binds to `127.0.0.1:4312` by default and uses an in-memory database unless explicitly configured otherwise. Do not proxy, tunnel or publicly deploy it. The [configuration guide](https://gitlab.com/datastorm-inc-group/analytics-banking/-/blob/75b405b4f676b97584887d86d5eacd5997222dd8/docs/configuration.md) explains local settings and GitLab file-type variables. An approved Sandbox run is a separate opt-in workflow; never paste credentials, hosted links, tokens or real account information into GitLab or chat.

## How Phase 1 is intended to work

1. **Connect with consent.** Explain the purpose and data categories before linking. Start with read-only U.S. personal checking, savings and credit-card activity in USD. Track the institution, link state, covered accounts and consent. The app should not ask the user to enter bank credentials into an Analytics Banking form.
2. **Ingest and check coverage.** Normalize account and transaction records with source, freshness and coverage. Handle retries, pending-to-posted transitions and internal transfers without counting a payment twice. Differentiate newly linked, history pending, stale and ready.
3. **Explain rather than guess.** Compare like periods. Tie each driver to the source records. Keep credit and liabilities out of spendable cash. An observed available balance needs its own source and timestamp; it is not inferred from transaction totals. Suppress or qualify results when data is incomplete or conflicting. The payday scenario is currently an offline research example, not a provider-backed forecast.
4. **Let the user take back control.** Show what was authorized, what remains connected and how to revoke or disconnect. Stop local access when consent ends, and report provider removal separately. Treat pending removal as pending. Export and deletion proofs must match what was actually removed, including any separately documented retention.

**Phase 3 security rigor applies from the start.** This is the bar, not a certification or a claim that controls already exist. Before a real-data pilot, independently verify identity and tenant isolation, least privilege and scoped access, consent enforcement on reads and background work, secret custody and key rotation, redacted logs, access and consent auditability, export and deletion, incident response, and recovery. Licensing and privacy applicability require qualified review. No production credentials, live bank data or launch without separate approval.

## Product roadmap: six layers, not six release phases

| Layer | What it is meant to do | Scope |
|---|---|---|
| **1. Account Aggregation** | Connect institutions with user consent and present a normalized view of supported accounts and activity. | **Phase 1 core.** Start with read-only eligible U.S. accounts in USD. Loans, holdings, crypto and wallets are future coverage. |
| **2. Financial Intelligence Engine** | Explain categories, spending drivers, corrections and exclusions with traceable evidence. | **Phase 1 slice.** Deterministic fixture insights first. Broader merchant intelligence, opportunity ranking and financial health need validated inputs and privacy review. |
| **3. Cash Flow Intelligence** | Explain changes in income, expenses and net cash flow across comparable periods. | **Phase 1 slice.** Historical comparison and fictional payday research. Bill prediction, recurring detection, forecasts and scenario modeling are later work, not available outcomes. |
| **4. Wealth Analytics** | Explain net worth, holdings, allocation, concentration and risk. | **Future.** Needs holdings and valuation sources, completeness rules and advice-boundary review. No trading. |
| **5. Business Finance Mode** | Give an authorized business team a separate view of cash, runway, revenue, expenses and reserves. | **Future.** Needs separate entity permissions and reconciliation to authoritative accounting inputs. The future DataStorm treasury dashboard is not the Phase 1 consumer dashboard. |
| **6. Predictive Banking AI** | Model possible outcomes with uncertainty, source explanations and a way to say “not enough data.” | **Future.** Needs explicit data-use permission, backtesting, monitoring and human review. No autonomous financial actions. |

The broader design explores digital twins, opportunity discovery, scenarios, fraud and risk signals, marketplace participation and possible KICK’S, DataStorm and Value Exchange integrations. These are roadmap concepts, not current product claims or permission to share financial data. Plaid is the only implemented Sandbox adapter in the drafts. MX and Finicity are candidates, not active integrations. Azure, Cloudflare, event infrastructure and multi-region topology in the design material are proposed, not deployment evidence.

**No money movement in Phase 1.** No payment initiation, transfer rails, custody, account opening, payouts, trading or automated execution. The [Money Movement Workflow](https://gitlab.com/datastorm-inc-group/analytics-banking/-/blob/75b405b4f676b97584887d86d5eacd5997222dd8/docs/workflow-architecture.md) is future design only. Any later proposal needs separate founder approval, a verified legal and partner model, independent review, and controls for authorization, reconciliation and recovery before implementation or activation.

## Next engineering and product gates

1. **Reconcile the draft stack and platform contracts.** Review dependencies and failing early branch checks. Compare both default-branch API designs against the 25-operation [development OpenAPI](https://gitlab.com/datastorm-inc-group/analytics-banking/-/blob/75b405b4f676b97584887d86d5eacd5997222dd8/spec/openapi.dev.json). Preserve draft-versus-implemented labels and resolve overlapping definitions before choosing a public contract. A `safe-spend` path in a design file is not an available endpoint or a product promise.
2. **Verify bank connections in an approved Sandbox.** Exercise two eligible synthetic institutions. Capture exact-revision evidence for consent, linking, delayed history, sync, duplicates, reconnect, disconnect, removal and privacy requests. Confirm what happens when the provider is unavailable or a second login overlaps an existing connection.
3. **Prove the consumer experience.** Build the provider-backed, two-bank read-only comparison only after source coverage is reliable. Keep dates, amounts and exclusions visible. Run the fictional payday study before interpreting engagement or willingness-to-pay figures as evidence.
4. **Review the go/no-go gates before using real data.** Record independent security findings, privacy and licensing decisions, provider selection, retention/deletion evidence and founder approval in the [Executive Dashboard](https://gitlab.com/datastorm-inc-group/analytics-banking/-/blob/75b405b4f676b97584887d86d5eacd5997222dd8/docs/executive-dashboard.md). Then reassess whether a narrowly authorized read-only pilot is justified. Green CI alone is not launch approval.

## Repository guide

| Default-branch design file | Purpose |
|---|---|
| [Financial Intelligence Platform](Financial%20Intelligence%20Platform) | Broad system blueprint, engines, infrastructure proposals and longer-term product vision. |
| [Master API Spec 3.1](Master%20API%20Spec%203.1) | OpenAPI 3.1 design baseline for the broad platform, not the running contract. |
| [Expanded V2](Expanded%20V2) | Another OpenAPI 3.1 design iteration with expanded governance and event concepts. Not a published v2 API and not assumed to supersede every v1 operation. |
| [Structure-Update](Structure-Update) | Proposed separation of modules, provider adapters, AI, documentation and infrastructure. Not the current on-disk directory tree. |
| [Combined API contract](spec/combined-api-v1.json) | Single contract: 25 observed operations (the running development API) + 38 proposed/gated/deferred, with status and source on every operation. |

In the development snapshot, `backend/` contains the loopback service; `config/` contains runtime validation; `demo/` and `prototype/` contain research demos; `spec/` contains contracts; `docs/` contains decisions and playbooks; and `tests/` holds regression checks. Start with the [specification register](https://gitlab.com/datastorm-inc-group/analytics-banking/-/blob/75b405b4f676b97584887d86d5eacd5997222dd8/docs/specification-register.md), [backend workflow](https://gitlab.com/datastorm-inc-group/analytics-banking/-/blob/75b405b4f676b97584887d86d5eacd5997222dd8/docs/backend-workflow.md), [Sandbox runbook](https://gitlab.com/datastorm-inc-group/analytics-banking/-/blob/75b405b4f676b97584887d86d5eacd5997222dd8/docs/plaid-hosted-sandbox.md), [security gates](https://gitlab.com/datastorm-inc-group/analytics-banking/-/blob/75b405b4f676b97584887d86d5eacd5997222dd8/docs/security.md), [licensing map](https://gitlab.com/datastorm-inc-group/analytics-banking/-/blob/75b405b4f676b97584887d86d5eacd5997222dd8/docs/licensing-map.md), and [validation plan](https://gitlab.com/datastorm-inc-group/analytics-banking/-/blob/75b405b4f676b97584887d86d5eacd5997222dd8/docs/validation.md).

The repository is private. The existing [LICENSE](LICENSE) is unchanged. License labels in design files are not a licensing decision for the code or evidence of regulatory authorization.

## Security scanning

Every merge request pipeline runs GitLab's built-in security scanning in the `test` stage. The scans are included in `.gitlab-ci.yml`:

- `Security/SAST.gitlab-ci.yml` — SAST scans the source code for vulnerabilities.
- `Security/Secret-Detection.gitlab-ci.yml` — Secret Detection scans for secrets, such as passwords, API keys, and tokens, in the code.

The scans also run on the default branch. They are enabled for merge requests by `AST_ENABLE_MR_PIPELINES: "true"` in `.gitlab-ci.yml`; without it, the security templates would run on `master` only. No extra configuration is required. Review any findings before merging.
