# Phase 3 security discipline, Phase 1 capabilities

Use [NIST CSF 2.0](https://www.nist.gov/publications/nist-cybersecurity-framework-csf-20) as an organizing reference, not a certification claim. Phase 3-grade is an internal bar for evidence and controls, not permission to build Phase 3 products.

## Gate 0: before any public test
- Written data-flow and threat model; synthetic fixtures only, no tokens, account identifiers or personal financial information in GitLab, demo, tests, event analytics or crash reports.
- Review changes, scan secrets and dependencies, document dependencies and protect release access. Separate environments, project-scoped access and MFA for staff/administrators. No payment SDK, scopes, endpoints, outbound rail integration or transfer UI, even if hidden.
- Track open findings and name release/incident owners; a security reviewer separate from the implementer signs off.

## Gate 1: before any real financial connection
- Agree on read-only fields, scope, consent text, data inventory and purpose; aggregator-hosted connection, prefer institution OAuth, never collect bank credentials. Store provider tokens only server-side in an encrypted managed store with rotation, narrowly scoped access and audit events. Do not collect full card/routing numbers. Keep development separate from production.
- Enforce server-side account ownership on reads, exports, and disconnects; isolate tenants in queries, caches, jobs and support tooling. Require hardened session controls and reauthentication for sensitive changes. Verify with two synthetic identities, including export/revoke and queued-job boundaries. Treat stale/missing feed as unavailable, never as a zero balance.
- Verify provider webhook authenticity, replay controls, deduplication, and fail-closed revocation. Disconnect immediately denies app/provider use, suspends jobs, and triggers provider revocation. Separately verify deletion of local data/derived records and explain any time-bounded obligations or backup retention. Test that a late webhook cannot resurrect disconnected data.
- Establish encrypted backups, restoration tests, minimized redacted audit logs, alert ownership, a documented incident response and notification path, and a tested integration kill switch. No raw financial payloads or credentials in general logs; no external AI analysis of real transactions in Phase 1.
- Independent review, recorded evidence, and a pilot sign-off by Security/Privacy, Product and founder. No open critical or high findings; any cross-account exposure, transfer capability, stale data presented as current, or post-revocation access blocks release.

Suggested evidence: data diagram and permissions inventory; deny/allow acceptance report; revocation/deletion trace; provider coverage and contract review; credential-rotation and restore drill; operational incident runbook. [Provider documentation example: Plaid transaction freshness and updates](https://plaid.com/docs/transactions/). No provider is selected.
