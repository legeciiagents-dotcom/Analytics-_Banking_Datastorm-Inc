# Integration Plan

Hand-off from `azure-project-scaffold` to `azure-project-integrate`. Execution mode: auto.

## Backend (`api/`)
- Folder: `api/` (Azure Functions v4, TypeScript, Node). Shared contracts: `shared/` (compiled into `api/dist/shared/` via relative imports).
- Build: `npm --prefix api run build` (also `npm --prefix shared run build`). `main`: `dist/api/src/functions/*.js`.
- Run: `func start` with cwd `api` (requires Azure Functions Core Tools, not yet installed per plan). Port 7071.
- Health: `GET /api/health` (healthy/degraded 200, unhealthy 503). OpenAPI: `GET /api/openapi.json`.
- Local emulators: `docker compose up -d` at repo root (postgres, azurite, redis). Local selection requires `AZURE_FUNCTIONS_ENVIRONMENT=Development` (already in `api/local.settings.json`).
- Env vars: see `.env.example`. Required: `AZURE_FUNCTIONS_ENVIRONMENT`, `DATABASE_URL`, `STORAGE_CONNECTION_STRING`, `REDIS_URL` (optional), `POSTGRES_USER/PASSWORD/DB`, `JWT_SECRET` (>=32 chars), `JWT_ISSUER`, `JWT_AUDIENCE`, `JWT_TTL_SECONDS`, provider vars `{PLAID|MX|FINICITY|TINK|TRUELAYER|AKOYA}_{CLIENT_ID,CLIENT_SECRET,WEBHOOK_SECRET,...}`.

## API routes (method + path)
- GET `/api/health`
- POST `/api/auth/register` (201 `User`), POST `/api/auth/login` (`{ user, token }`), GET `/api/auth/me` (API Login = Yes; derived routes)
- POST `/api/links/token`, POST `/api/links/exchange`
- GET `/api/institutions`, POST `/api/institutions/{id}/sync` (202), DELETE `/api/institutions/{id}` (204)
- GET `/api/accounts`, GET `/api/accounts/{id}`, GET `/api/accounts/{id}/transactions` (`cursor`, `from`, `to`, `category`)
- GET `/api/analytics/net-worth`, GET `/api/analytics/spending?period=YYYY-MM`
- POST `/api/webhooks/{provider}` (HMAC `x-webhook-signature`, no bearer token)
- DELETE `/api/me/data` (204)
- All except health, auth, webhooks and openapi require `Authorization: Bearer <jwt>`.
- Auth middleware: `api/src/middleware/`; auth service: `api/src/services/auth/`; JWT signing config via `JWT_*` env vars.

## Frontend (`web/`)
- Build: `npm --prefix web run build`; dev: `npm --prefix web run dev` (Vite, `host: true`, `allowedHosts: true`); test: `npm --prefix web test`. Add `/api` dev proxy to `http://localhost:7071` in `web/vite.config.ts`.
- API seam to swap: `web/src/api/index.ts` (currently `mockClient`) -> live client implementing `ApiClient` in `web/src/api/types.ts`. Keep `types.ts` (contains `ApiClient` and `ApiError`).
- `ApiClient` methods to implement live, method-for-method: `createLinkToken`, `exchangeLinkToken`, `listInstitutions`, `syncInstitution`, `deleteInstitution`, `listAccounts`, `getAccount`, `listTransactions`, `getNetWorth`, `getSpending`, `deleteMyData`, `getCurrentUser`, `login`, `logout`, `createAccount`, `listProviders`, `searchInstitutions`.
- Methods with no plan route: `getCurrentUser` -> `GET /api/auth/me`; `login`/`createAccount` -> auth routes; `logout` -> clear in-memory token client-side; `listProviders` -> static list (plaid, mx, finicity, tink, truelayer, akoya); `searchInstitutions` -> add a route or filter client-side.
- Remove local auto-login seed (auth provider must call live `getCurrentUser`, show login when unauthenticated). Keep Create account page.
- Mock files to delete: `web/src/api/mockClient.ts`, `web/src/api/previewState.ts`, `web/src/api/MockStateSwitcher.tsx`, `web/src/api/seam.test.ts`, `web/src/mocks/data.ts`. `web/src/test/fakeApi.ts` stays.
- Local types in `web/src/types/` may be replaced by `shared/` imports (`@analytics-banking/shared`).

## Database (PostgreSQL)
- Migrations: directory `api/migrations/` (see its README; tool: plain SQL files, applied in order). **NO seed data.**
- Connection env: `DATABASE_URL` (local), `POSTGRES_HOST/PORT/DATABASE/ENTRA_USER` (production, managed identity).
- Tables: `users`, `institutions`, `accounts`, `transactions`, `analytics_snapshots`; columns and constraints are in `api/migrations/README.md`. Provider tokens are stored in blob container `provider-credentials`, referenced by `institutions.credential_ref`.

## Shared types
- Package `shared/` (`@analytics-banking/shared`; exports `.`, `./types`, `./schemas`). The API imports it by relative path; the web app currently uses local types.

## Services
- Blob Storage (Essential) - Azurite locally, managed identity in production.
- PostgreSQL (Essential) - local DATABASE_URL, Entra token auth in production.
- Redis (Enhancement) - degrades to no-op cache; never blocks requests.
- Provider adapters (Enhancement): plaid, mx, finicity, tink, truelayer, akoya in `api/src/services/providers/`; only Plaid has a complete flow, verify the others against sandboxes.

## Integration results

- Migrations: `api/migrations/0001_init.up.sql` / `.down.sql` (users, institutions, accounts, transactions, analytics_snapshots; constraints and indexes, no seed data). Runner `api/scripts/migrate.cjs` via `npm --prefix api run migrate` / `migrate:status` / `migrate:rollback`. Applied, rolled back and re-applied against local Postgres (port 5440).
- Backend smoke test: `func start` registered all 17 functions; `GET /api/health` 200 (degraded: Redis not running, by design); every route probed returned a structured response or clean 4xx, no 500s (`POST /api/links/token` for Plaid returns 503 until Plaid sandbox credentials are set). Cache now fails fast when Redis is down (`RedisCacheService.ready()`).
- Frontend: `web/src/api/client.ts` live client behind the `api` seam; mock layer, Mock State Switcher and demo login hint removed; `/api` Vite proxy to `http://localhost:7071`; entity types re-exported from `shared/`. `searchInstitutions` removed: the provider's hosted widget (`web/src/lib/providerLink.ts`, Plaid only) selects the institution.
- End-to-end: browser at `http://localhost:5173` signed in against the live API; `/api/auth/login`, `/api/accounts` and `/api/analytics/net-worth` returned 200 through the proxy and the dashboard rendered the real empty state.
