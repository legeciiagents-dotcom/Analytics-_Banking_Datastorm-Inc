# Analytics Banking™ | Six product layers

These are product capabilities, **not six release phases**. Phase 1 delivers a narrow, read-only slice of Layers 1–3. Layers 4–6 remain roadmap items. The Phase 3 security standard applies from the start; it does not authorize additional product capabilities or money movement.

| Layer | What it does | Phase 1 status and acceptance |
|---|---|---|
| **1. Account Aggregation** | Connects institutions with consent and normalizes account/transaction data, with source, owner, coverage and freshness. The broader vision includes checking, savings, credit cards, loans, investments, crypto and digital wallets. | **Core.** Start with eligible U.S. personal checking, savings and credit-card activity in USD. Fictional flow works; Hosted Link, reconnect, transaction sync and disconnect are mock-tested. Verify two eligible test institutions in the actual Sandbox, with visible freshness and immediate revocation. Other asset classes and geographies are deferred. |
| **2. Financial Intelligence Engine** | Turns source records into explainable spending and category changes. Reconciles pending/posting and internal transfers without double counting. The broader layer adds merchant, geography and benchmark insights. | **Limited.** Deterministic classification and explanations on fixtures. Prove traceability back to source records and how corrections affect results. Rich merchant/location features and peer comparisons need separate coverage and privacy review. |
| **3. Cash Flow Intelligence** | Explains changes in income, expenses and net cash flow over comparable periods. Adds seasonality, savings velocity, burn and runway later where inputs support them. | **Limited.** Two-institution fictional comparison works. Validate against provider Sandbox data, show period and coverage, and withhold totals when inputs are stale, partial or non-comparable. No forecast, projected liquidity, or “safe to move” amount in Phase 1. |
| **4. Wealth Analytics** | Consolidates supported holdings for net worth, allocation, concentration and risk visibility. | **Deferred.** Requires authorized holdings and liability coverage, valuation timestamps, currency policy, completeness rules and review of analytics versus personalized investment advice. No trading. |
| **5. Business Finance Mode** | Offers a separate business view for entity cash, revenue, expenses, payroll/tax reserves and treasury reporting. | **Deferred.** Requires entity authorization, role boundaries, segregation from personal accounts and reconciliation with authoritative accounting sources before claiming MRR, margin or runway. No payroll, tax or treasury execution. |
| **6. Predictive Banking AI** | Uses validated history to forecast trends and explain uncertainty, rather than replacing source records. | **Deferred.** Requires explicit data-use permission, backtesting against simple baselines, safeguards for missing data and drift, and a clear uncertainty/abstention policy. No real-transaction AI in Phase 1, no personalized transfer advice, and no authority to move funds. |

## How the layers fit

```text
1  Consented, scoped sources and normalized records
   └─→ 2  Categorization, reconciliation and traceable explanations
          └─→ 3  Comparable cash-flow periods and drivers

4 Wealth and 5 Business extend the model only with separately approved
holdings/valuation and entity/accounting data. They are not MVP dependencies.

6 Predictive AI consumes approved, validated history only.
It cannot authorize actions, widen consent, or overwrite source records.
```

The [consumer dashboard](executive-dashboard.md) presents the Phase 1 slice across Layers 1–3. The DataStorm treasury dashboard is a later Layer 5 view, with any predictive use reviewed separately. The [future Money Movement Workflow](workflow-architecture.md) is a separate gated system, **not an automatic output of Layer 6**. See the [licensing map](licensing-map.md), [security gates](security.md), and [source coverage](concept-coverage.md).

**Build order:** Verify read-only linking, sync, reconnect and revocation with approved Sandbox credentials (Layer 1). Then prove an explainable two-bank comparison in the consumer dashboard (Layers 2–3). Pass independent security and privacy gates before any live pilot.
