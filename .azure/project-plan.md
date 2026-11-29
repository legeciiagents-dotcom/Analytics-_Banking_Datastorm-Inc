# Project Plan

**Status**: Integrated
**Created**: 2026-11-29
**Mode**: NEW
**Execution Mode**: auto

---

## 1. Project Overview

**Goal**: Analytics Banking is a unified financial intelligence platform that aggregates a user's checking, savings, credit card, loan, investment, retirement, crypto, and digital wallet accounts into one dashboard through aggregation providers (Plaid, MX, Finicity, Tink, TrueLayer, Akoya). The project is designed so that every module is independently testable.

**App Type**: SPA + API

**API Login**: Yes

**Mode**: NEW

**Deployment Plan**: No deployment plan found

---

## 2. Analytics Banking API — Azure Functions

| Component | Technology |
|-----------|-----------|
| **Language** | TypeScript |
| **Runtime** | Node |
| **Framework** | Azure Functions |
| **Package Manager** | npm |
| **Test Runner** | vitest |
| **Mocking Library** | vi.mock |
| **Test Command** | npm test |
| **Orchestration** | docker-compose |

---

## 3. Analytics Banking Dashboard — Web App

| Component | Technology |
|-----------|-----------|
| **Language** | TypeScript |
| **Framework** | React + Vite |
| **Package Manager** | npm |
| **Test Runner** | vitest |
| **Mocking Library** | vi.mock |
| **Test Command** | npm test |

---

## 4. Services Required

| Azure Service | Role in App | Environment Variable | Default Value (Local) | Classification |
|---------------|------------|---------------------|----------------------|----------------|
| Blob Storage | Functions associated storage account (AzureWebJobsStorage) and raw provider payload / export archive | STORAGE_CONNECTION_STRING | UseDevelopmentStorage=true | Essential |
| PostgreSQL | Primary store for linked institutions, accounts, balances, transactions, and analytics snapshots | DATABASE_URL | postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@localhost:5432/analyticsbanking | Essential |
| Redis | Cached balances, net worth summaries, and provider sync state | REDIS_URL | redis://localhost:6379 | Enhancement |

---

## 5. Prerequisites

### Run

| Tool | Service(s) | Installed | Version |
|------|-----------|-----------|---------|
| Node.js | * | ✅ | v24.21.0 |
| npm | * | ✅ | 11.19.0 |
| Azure Functions Core Tools | analytics-api | ❓ | — |

### Debug

| Tool | Service(s) | Installed | Version |
|------|-----------|-----------|---------|
| Docker | analytics-api | ✅ | 29.9.3 |
| Docker Compose | analytics-api | ✅ | v5.7.1 |
| Microsoft Edge | web-app | ✅ | — |
| ms-azuretools.vscode-azurefunctions | analytics-api | ✅ | 1.23.0 |

---

## 6. Design System & UI

**Component Library**: Fluent UI v9
**Style Direction**: Calm, data-dense financial console with white cards on a cool grey canvas, 6px corners, and restrained elevation. Numbers are the hero: large tabular balances, clear positive/negative colour, and scannable account groups.
**Typography**: Segoe UI Variable, system-ui

### Color Palette

| Token | Hex | Usage |
|-------|-----|-------|
| `primary` | `#640f75` | Primary buttons, active navigation, links, and the connected-institution status accent |
| `accent` | `#2ad71d` | Chart series highlights, net worth trend line, and secondary calls to action |
| `surface` | `#F3F6F8` | Page canvas behind account cards and transaction tables |
| `text` | `#0F172A` | Balances, account names, and transaction descriptions |
| `muted` | `#475569` | Account masks, institution names, timestamps, and sync status captions |
| `border` | `#D3DCE4` | Card outlines, table row dividers, and input borders |

### Pages

| Page | Route | Purpose | Layout |
|------|-------|---------|--------|
| Dashboard | `/` | Unified view of every linked account grouped by type with total net worth | `header, nav, main(kpi-row + card-list + table), footer` |
| Account Detail | `/accounts/:id` | Balance, details, and filterable transaction history for one account | `header, nav, two-column(card+table), action-bar` |
| Net Worth | `/net-worth` | Assets versus liabilities, trend, and spending analytics | `header, nav, grid, table, footer` |
| Connections | `/connections` | Connect a new institution through a provider and manage or disconnect linked ones | `header, nav, card-list, modal, footer` |

> Sign-in is handled by the identity flow before the app shell; the planning preview shows the authenticated experience.

### Sample Content

```
Dashboard — accounts:
| Account                  | Institution        | Type        | Balance        | Status        |
| Everyday Checking ••4821 | Chase              | Checking    | $8,432.17      | Synced        |
| High-Yield Savings ••1190| Ally Bank          | Savings     | $24,650.00     | Synced        |
| Sapphire Reserve ••7733  | Chase              | Credit card | -$1,284.56     | Synced        |
| Auto Loan ••0452         | Capital One        | Loan        | -$14,920.40    | Synced        |
| Brokerage ••3308         | Fidelity           | Investment  | $61,305.88     | Synced        |
| 401(k) ••9917            | Vanguard           | Retirement  | $98,742.10     | Needs reconnect |
| Bitcoin Wallet           | Coinbase           | Crypto      | $7,215.34      | Synced        |
| PayPal Balance           | PayPal             | Wallet      | $312.45        | Synced        |
Net worth: $184,454.41 · Assets: $200,658.94 · Liabilities: $16,204.96 · Change this month: +2.4%

Account Detail — transactions for Everyday Checking ••4821:
| Date       | Description              | Category       | Amount     | Status  |
| Nov 28     | Whole Foods Market       | Groceries      | -$86.42    | Posted  |
| Nov 27     | Acme Corp Payroll        | Income         | +$3,150.00 | Posted  |
| Nov 26     | Con Edison               | Utilities      | -$142.18   | Posted  |
| Nov 25     | Spotify                  | Subscriptions  | -$11.99    | Posted  |
| Nov 25     | Shell Gas Station        | Transport      | -$54.30    | Pending |
Details: Routing ••0021 · Available $8,432.17 · Last synced 5 minutes ago via Plaid

Net Worth — breakdown:
| Group              | Amount        | Share |
| Cash               | $33,082.17    | 16.5% |
| Investments        | $61,305.88    | 30.5% |
| Retirement         | $98,742.10    | 49.2% |
| Crypto and wallets | $7,527.79     | 3.8%  |
| Liabilities        | -$16,204.96   | —     |
Spending by category (Nov): Housing $1,850 · Groceries $612 · Transport $284 · Dining $243 · Subscriptions $96

Connections — linked institutions:
| Institution  | Provider  | Accounts | Last synced      | Status          |
| Chase        | Plaid     | 2        | 5 minutes ago    | Connected       |
| Ally Bank    | MX        | 1        | 12 minutes ago   | Connected       |
| Fidelity     | Akoya     | 1        | 1 hour ago       | Connected       |
| Vanguard     | Finicity  | 1        | 6 days ago       | Needs reconnect |
| Coinbase     | Plaid     | 1        | 25 minutes ago   | Connected       |
Connect flow: Choose provider (Plaid, MX, Finicity, Tink, TrueLayer, Akoya) · Search institution: "Bank of America"
```

---

## 7. Project Structure

```
project-root/
├── .azure/
│   └── project-plan.md
├── .env.example
├── .gitignore
├── docker-compose.yml
├── package.json                    ← Root workspace config
├── api/                            ← Azure Functions (TypeScript)
│   ├── host.json
│   ├── local.settings.json
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── functions/              ← One handler per file
│   │   │   ├── health.ts
│   │   │   ├── link-token.ts
│   │   │   ├── exchange-token.ts
│   │   │   ├── institutions.ts
│   │   │   ├── accounts.ts
│   │   │   ├── transactions.ts
│   │   │   ├── analytics.ts
│   │   │   ├── provider-webhook.ts
│   │   │   └── data-deletion.ts
│   │   ├── services/
│   │   │   ├── interfaces/         ← Provider, repository, cache, storage contracts
│   │   │   ├── providers/          ← Plaid, MX, Finicity, Tink, TrueLayer, Akoya adapters
│   │   │   ├── config.ts
│   │   │   └── registry.ts
│   │   ├── errors/
│   │   └── middleware/             ← Auth, validation, error handling
│   ├── migrations/
│   └── tests/
│       ├── fixtures/
│       ├── mocks/
│       ├── services/
│       └── functions/
├── web/                            ← React + Vite dashboard
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── api/client.ts           ← Typed API client
│       ├── components/
│       ├── pages/
│       │   ├── Dashboard.tsx
│       │   ├── AccountDetail.tsx
│       │   ├── NetWorth.tsx
│       │   └── Connections.tsx
│       └── hooks/
└── shared/                         ← Shared types and schemas
    ├── package.json
    ├── types/
    │   ├── entities.ts
    │   └── api.ts
    └── schemas/
        └── validation.ts
```

---

## 8. Route Definitions

| # | Method | Path | Description | Request Body | Response Body | Status Codes |
|---|--------|------|-------------|-------------|--------------|-------------|
| 1 | GET | `/api/health` | Health check | — | `{ status, services }` | 200, 503 |
| 2 | POST | `/api/links/token` | Create a provider link token for the chosen provider | `{ provider }` | `{ linkToken, expiresAt }` | 200, 401, 422 |
| 3 | POST | `/api/links/exchange` | Exchange a public token and create the institution link | `{ provider, publicToken }` | `Institution` | 201, 401, 422 |
| 4 | GET | `/api/institutions` | List linked institutions and sync status | — | `Institution[]` | 200, 401 |
| 5 | POST | `/api/institutions/{id}/sync` | Trigger a refresh of accounts and transactions | — | `{ status }` | 202, 401, 404 |
| 6 | DELETE | `/api/institutions/{id}` | Unlink an institution and delete its data | — | — | 204, 401, 404 |
| 7 | GET | `/api/accounts` | List unified accounts with balances, grouped by type | — | `Account[]` | 200, 401 |
| 8 | GET | `/api/accounts/{id}` | Get one account | — | `Account` | 200, 401, 404 |
| 9 | GET | `/api/accounts/{id}/transactions` | List transactions with date, category, and paging filters | — | `{ items: Transaction[], nextCursor }` | 200, 401, 404 |
| 10 | GET | `/api/analytics/net-worth` | Net worth, assets, liabilities, and trend | — | `NetWorthSummary` | 200, 401 |
| 11 | GET | `/api/analytics/spending` | Spending totals by category and period | — | `SpendingSummary` | 200, 401, 422 |
| 12 | POST | `/api/webhooks/{provider}` | Receive provider webhooks (signature verified) | provider payload | `{ received }` | 200, 400, 401 |
| 13 | DELETE | `/api/me/data` | Delete all of the user's linked data | — | — | 204, 401 |

---

## 9. Next Steps

1. Run **azure-project-scaffold** to execute this plan
2. Run **azure-project-integrate** to wire the frontend to live data, smoke-test the backend, and create the migrations
3. Run **azure-debug-plan** → **azure-debug-generate** for Docker emulators and VS Code debugging
4. Run the **azure-deploy** agent when ready; it uses **azure-app-onboard** for architecture, cost estimation, IaC generation, provisioning, and health verification
