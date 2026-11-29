# Azure Debug Plan

> This plan is the source of truth for generating the
> VS Code debug setup in this workspace.
>
> **Status:** Implemented
> **Execution Mode:** Auto
> **Created:** 2026-11-29T17:57:18-05:00
> **Last Updated:** 2026-11-29T18:40:00-05:00
>
> <!-- Guided Mode (default) - hand-holds the user through review and approval before generating. -->
> <!-- Auto Mode (aka YOLO mode) — skips approval gates and runs generation unattended. -->

---

## Prerequisites

| Tool / Extension | Category | Service(s) | Installed | Version |
|------------------|----------|------------|-----------|---------|
| Node.js | Runtime | * | ✅ | v24.21.0 |
| npm | Package manager | * | ✅ | 11.19.0 |
| Azure Functions Core Tools | Runtime | analytics-api | ✅ | 4.17.0 |
| Docker | Container runtime | analytics-api | ❓ | 29.9.3 (CLI found; engine returned 500, start Docker Desktop) |
| Docker Compose | Compose provider | analytics-api | ✅ | v5.7.1 |
| Microsoft Edge | Browser | analytics-web | ✅ | 159.0.4402.13 |
| ms-azuretools.vscode-azurefunctions | VS Code extension | analytics-api | ✅ | 1.23.0 |

> ⚠️ **Action required:** Docker CLI is installed but the Docker engine did not respond (`500 Internal Server Error` on the engine pipe). Start Docker Desktop before launching emulators.

---

## Debug Configurations

Each checked row below produces a VS Code debug configuration in the `.vscode/launch.json`.

| Generate | Debug Config Name | Service Label | Service Root | Project Type | Runtime | Version | Azure Dependencies |
|----------|--------------------|---------------|--------------|--------------|---------|---------|-----|
| [x] | Analytics API (debug) | analytics-api | ./api | functions | node-ts | 24.x | Azure Storage, PostgreSQL, Redis |
| [x] | Analytics Dashboard (debug) | analytics-web | ./web | frontend-spa | node-ts | 24.x | — |
| [x] | Debug All Services | Debug All Services | | *Compound Config* | | | |

> ℹ️ **Proxy detected:** analytics-web proxies `/api` to `http://localhost:7071` (`web/vite.config.ts`). The compound config starts analytics-api before analytics-web.
>
> ℹ️ **Excluded:** `shared/` (library, no entry point) and `analytics-banking/` (documentation, specs and a standalone prototype, not part of the running stack).
>
> ℹ️ **API build:** the Functions entry is `dist/api/src/functions/*.js`; the `func` host task must run `npm --prefix api run build` (the `prestart` script cleans and compiles) before the host starts, and attaches the Node debugger on port 9229.

<details>
<summary>ℹ️ Project Type Descriptions</summary>

| Project Type | Description |
|-------------|-------------|
| functions | Azure Functions — serverless compute with triggers and bindings |
| frontend-spa | Single-page application served by a dev server (Vite) |

</details>

---

## Orchestrator

| Orchestrator | Container Runtime | Compose Command | Description |
|-------------|-------------------|-----------------|-------------|
| Docker Compose | Docker | `docker compose` | Uses the existing root `docker-compose.yml` to orchestrate Postgres, Azurite and Redis during local development. Podman is not installed. |

> ⚠️ **Existing `docker-compose.yml` must be merged, not overwritten.** It already defines `postgres`, `azurite` and `redis`. Generation only adjusts the PostgreSQL host port mapping (`5432:5432` → `5440:5432`) so it matches `DATABASE_URL` in `api/local.settings.json` and avoids the PostgreSQL process already listening on 5432. A native PostgreSQL 18 instance (data in `data/pg`) currently serves port 5440; stop it before starting the container, since the container uses `./data/postgres` and a PostgreSQL 16 image cannot read the PG18 data directory. Re-run migrations after the first container start.

---

## Emulators

| Dependent Service | Emulator | Purpose |
|-------------------|----------|---------|
| Azure Storage | Azurite Container | Functions host storage (`AzureWebJobsStorage`) and raw provider payload / export blobs (`STORAGE_CONNECTION_STRING`); ports 10000-10002 |
| PostgreSQL | PostgreSQL Container (16) | Users, institutions, accounts, transactions and analytics snapshots; host port 5440 |
| Redis | Redis Container (7) | Cached balances, net worth summaries and provider sync state; port 6379 (the API degrades gracefully without it) |

---

## Architecture Diagram

During debugging the Vite dashboard proxies `/api` to the Functions host, which talks to the Postgres, Azurite and Redis containers.

```mermaid
graph LR
    WEB["Analytics Dashboard<br/>Vite :5173"] -->|"/api proxy"| API["Analytics API<br/>Azure Functions :7071"]
    API -->|"pg"| PG[("PostgreSQL<br/>:5440")]
    API -->|"@azure/storage-blob"| AZ["Azurite<br/>:10000-10002"]
    API -->|"ioredis"| RD[("Redis<br/>:6379")]
```

---

## Migrations

When selected, the generation phase creates automated VS Code tasks that run migration scripts on launch — so emulator databases are automatically provisioned with the correct schema before the app starts debugging. No manual migration steps needed.

| Generate | Service | Migration Tool |
|----------|---------|---------------|
| [x] | analytics-api | Raw SQL (`api/migrations/*.up.sql` via `api/scripts/migrate.cjs`; `npm --prefix api run migrate`) |

---

## API Test Collections

When selected, the generation phase produces lightweight, runnable API test scripts in the project so you can quickly smoke-test endpoints and triggers once everything is launched and connected locally.

| Generate | Service | Description |
|----------|---------|-------------|
| [x] | analytics-api | <details><summary>HTTP Endpoints (17)</summary><br>GET /api/health<br>GET /api/openapi.json<br>POST /api/auth/register<br>POST /api/auth/login<br>GET /api/auth/me<br>POST /api/links/token<br>POST /api/links/exchange<br>GET /api/institutions<br>DELETE /api/institutions/{id}<br>POST /api/institutions/{id}/sync<br>GET /api/accounts<br>GET /api/accounts/{id}<br>GET /api/accounts/{id}/transactions<br>GET /api/analytics/net-worth<br>GET /api/analytics/spending<br>POST /api/webhooks/{provider}<br>DELETE /api/me/data<br><br></details> |

---

## Convenience Scripts

| Generate | Script | Registered In | Description |
|----------|--------|---------------|-------------|
| [x] | emulators:start | ./package.json | Start Postgres, Azurite and Redis in the background, preserving existing data |
| [x] | emulators:stop | ./package.json | Stop all running emulators |
| [x] | emulators:clean | ./package.json | Stop emulators and delete all emulator data (fresh start) |
| [x] | db:migrate | ./package.json | Apply pending database migrations (`npm --prefix api run migrate`) to the emulator database |

---

## Debug Configuration Checklist

| Configuration | Static validation | Live validation |
|---------------|-------------------|-----------------|
| Analytics API (debug) | ✅ launch/tasks JSON valid, `outFiles` -> `api/dist`, port 9229, `sourceMap` true | ❌ Not run: Docker engine returned 500, emulators could not start |
| Analytics Dashboard (debug) | ✅ msedge launch, Vite `--port 5173 --strictPort`, background matcher | ❌ Not run: depends on API start |
| Debug All Services | ✅ sequenced task `Debug All Services: start` (API then web), `stopAll` | ❌ Not run: Docker engine unavailable |

> Start Docker Desktop, stop the native PostgreSQL 18 on 5440, then press F5 to complete live validation. `docker compose` config parses; the postgres host port is now `5440:5432`.

---

## Debug Configuration Checklist

Debug Configuration Checklist:
❌ Analytics API (debug) — config statically validated and API build passes (tsc exit 0, source maps emitted to api/dist); live host start not run: Docker engine unresponsive, so Postgres/Azurite/Redis containers could not start
❌ Analytics Dashboard (debug) — config statically validated (Vite on strict port 5173, msedge launch); live dev-server run not performed
❌ Debug All Services — task graph validated statically (each service start task appears once, all labels resolve); live compound run not performed

> ✅ Final teardown — no processes or emulators were started by validation; nothing left running.
> ⚠️ Start Docker Desktop and stop the native PostgreSQL on port 5440 before the first F5 (the compose postgres container maps host port 5440).
