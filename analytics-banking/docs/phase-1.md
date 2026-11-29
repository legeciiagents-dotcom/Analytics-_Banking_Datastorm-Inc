# Phase 1: observe and explain

## First user and first job
Test with U.S. independent professionals who juggle at least two institutions and review their own monthly cash flow. Start with personal U.S. checking, savings, and credit-card activity in USD. This is a proposed initial audience, not a finding. Business-account access, entity views, approval roles, investments, crypto, international institutions, and portfolio or treasury analytics are deferred. Interview participants about those needs without implementing them.

## User experience
1. Open a clearly labeled fictional demo without signing in or connecting a bank.
2. See accounts, available data dates, and a monthly cash-flow comparison. Label amounts as observed, inferred, stale, pending, or unavailable. Never present a stale or partial total as complete.
3. Open “What changed?” and reconcile the amount to a small number of drivers, then inspect the underlying transactions. Counts, totals and explanations are deterministic, not AI-generated. Allow users to flag a category or comparison error; do not silently overwrite source data.
4. Where a real connection is later approved, show what the app can read, which institutions/accounts are connected, last successful sync, and how to revoke or request deletion. Make “read-only” and “not a bank” unambiguous without relying on fine print. Public brand wording requires review.

## Accuracy rules
Compare equal periods when a month is incomplete; distinguish dates and timestamps. Match suspected internal transfers and card repayments without counting both sides as expenses; uncertain matches stay visibly unresolved. Handle refunds, pending-to-posted replacements, and missing connections. Show contribution amounts that add up to the displayed change. If account coverage differs, flag it rather than silently implying apples-to-apples. Never claim an explanation is causal when the data supports only a contribution.

## Sequence
- **P0**: Paper/HTML prototype and fictional fixture; include stale source, pending replacement, matched and ambiguous transfers, and missing data. No external dependencies or production data.
- **P0**: Test whether the explanation beats a plain dashboard and users understand read-only access.
- **P0**: Approve entity/name, scope and data-flow review. Verify provider coverage, product permissions, pricing, restrictions and decline/failure cases; select no vendor until due diligence.
- **P1**: Only after review, build one provider sandbox adapter, with independent deny/revoke and isolation evidence. No partner sign-up or credentials assumed.
- **Later in Phase 1 only if approved**: limited read-only pilot with eligible institutions and a fixed cohort after every live-data gate passes. No live activation by default.

Explicitly excluded: bank accounts issued by Analytics Banking, moving/scheduling/recommending specific transfers, custody, deposits, ACH/card/wire integrations, payees, account/routing-number collection, payroll execution, paid financial referrals, and “safe to move” advice. Past observed transfers can be displayed/classified; never executable.
