# Executive dashboard | development specification and review board

Two financial dashboards are in the concept: **consumer view** and **DataStorm treasury view**. Do not confuse these with the internal release board below. This document is a spec and decision board in GitLab, not a shipped or hosted dashboard.

## Consumer view: Phase 1 build next after provider verification

1. **Connected accounts:** institution and masked labels, included account types, consent scope, date range, last successful sync and state. Distinguish “linked” from “ready for comparison.” Provide reconnect, disconnect and privacy controls.
2. **What changed:** comparable-period cash flow, income/expense categories and major contributors; period and currency visible. Every contribution must tie to source transactions. Deduplicate pending/posting and internal transfers where evidence supports it. Flag excluded accounts, missing history and ambiguous transactions; withhold totals when not comparable.
3. **Cash coverage:** only show supported observed balances with an as-of source and labeled coverage; distinguish cash from credit and liabilities. If not verified, omit the cash card or show unavailable. Don't substitute a transaction total for available cash. Research an accessible category chart plus table; fixture previews are not live data.
4. **Later:** whole-portfolio net worth, investment/crypto holdings, richer merchant or geographic intelligence, projected bills/payroll, safe-to-save amounts, debt optimization and smart actions. No actionable forecasts, advice, transfer buttons, or inferred recurring bill presented as certain in Phase 1.

## Treasury view: later; no real corporate data

Keep personal and company tenants, consents and roles separate. Design a distinct accounting/treasury data model for cash position, runway, burn, MRR, margin and operating/payroll/tax/investment reserves. Each metric needs an owner, definition, cutoff, tie-out to a ledger or other authoritative inputs, and coverage note; do not infer MRR or profit from bank deposits alone. Vendor/payroll risk, concentration and liquidity scoring, expected yield and treasury actions are separate future gates. Sample DataStorm and consumer figures in the PDFs are fictional concept examples and never default financial data.

## Internal founder board | snapshot 2026-11-27

| Gate | Status and evidence | Owner role and next evidence |
|---|---|---|
| Fixture workflow | Verified with fictional data: [draft !3](https://gitlab.com/datastorm-inc-group/analytics-banking/-/merge_requests/3), [CI](https://gitlab.com/datastorm-inc-group/analytics-banking/-/pipelines/3122697373). | Engineering: maintain regression coverage. |
| Hosted Link | Mock-verified: [draft !4](https://gitlab.com/datastorm-inc-group/analytics-banking/-/merge_requests/4), [CI on 8b8a4ad](https://gitlab.com/datastorm-inc-group/analytics-banking/-/pipelines/3122955720). | Engineering: approved credentials secured outside chat/source; run link, initial history, reconnect, sync and disconnect with test institutions. |
| Dashboard comparison | Fictional comparison works; no verified Sandbox-backed consumer view or two-bank comparison. | Product + Engineering: build comparable periods, mismatched coverage and source drilldown; usability test per [validation plan](validation.md). |
| Real-data pilot | Blocked: no live data approval, independent security sign-off or vendor/legal clearance. | Security/Privacy, founder and counsel: collect [gate evidence](security.md), approve candidate's scope and retention, decide entity and brand. |
| Money movement | Out of Phase 1; design only. | Founder, counsel, Security and Operations: separate authorization and [licensing review](licensing-map.md). |

Evidence labels: planned, built/unverified, fixture-verified, mock-verified, provider-Sandbox-verified, independently reviewed, founder-approved. A green pipeline proves only its checks. Merge and deployment are tracked separately. Do not update a status without dated, exact-revision evidence; use unknown rather than inventing metrics. No financial records, credentials or personal data in the founder board. No draft was merged or deployed at the time of this snapshot.
