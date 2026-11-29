# Development configuration

The project has one Node 24+ CLI-only API entry point. From the repository root run `npm test` or `npm run workflow` without installing dependencies or supplying credentials. Start the API with `AB_BACKEND_MODE=fixture npm start` (Bash), or set `$env:AB_BACKEND_MODE = "fixture"` then run `npm start` (PowerShell). It listens only on 127.0.0.1. Do not expose it through a proxy, tunnel or deployment.

## Configuration reference

[.env.example](../.env.example) is a non-secret reference. The app does not implicitly load dotenv files. Supply environment variables explicitly via the shell or an approved launcher. Never source an untrusted env file as a script.

| Variable | Purpose |
|---|---|
| `AB_BACKEND_MODE` | Explicit `fixture` or `plaid-sandbox`. Both reject `NODE_ENV=production`. |
| `AB_BACKEND_PORT` | Local TCP port, default `4312`. |
| `AB_FIXTURE_DB` | Defaults to `:memory:` in fixture mode; Sandbox requires a persistent, private `.sqlite` or `.sqlite3` file. |
| `AB_SANDBOX_VAULT_DB` | Separate persistent private SQLite file required in Sandbox mode. File paths are not GitLab File variables. |
| `PLAID_CLIENT_ID` / `PLAID_CLIENT_ID_FILE` | Sandbox provider client ID; use exactly one source. |
| `PLAID_SANDBOX_SECRET` / `PLAID_SANDBOX_SECRET_FILE` | Sandbox provider secret; use exactly one source. |
| `AB_SANDBOX_VAULT_KEY` / `AB_SANDBOX_VAULT_KEY_FILE` | 32-byte vault key encoded as 64 hex characters; use exactly one source. |
| `AB_PLAID_SANDBOX` | Set to `1` only to explicitly run the separate Sandbox smoke tool. Never set by routine CI. |

Each `*_FILE` variable holds a path to a UTF-8 file containing just the value, with at most one final LF or CRLF. Do not wrap the value in quotes or write an assignment in that file. The loader rejects dual definitions, blank or multiline input, and unreadable or oversized files, without printing the value or path. The fixture does not read Sandbox secret files. Keep any local secret files private, preferably outside the checkout; `.local/`, local `.env` variants, and SQLite files/sidecars are ignored. Create database parent directories yourself with access restricted to the operator. Don't share or sync the directory. Do not change an existing vault key or discard its database as part of a configuration migration.

## GitLab file-type variables

In a separately approved Sandbox job, an authorized maintainer can configure a GitLab CI/CD variable with **Type: File** and the exact `*_FILE` key. GitLab sets that variable to a temporary path. Prefer a secret manager; if using GitLab, restrict the variable to protected refs and the specific Sandbox environment, disable expansion, and mask/hide where supported. Do not add these to ordinary branch or draft-MR verification, copy them into workspace files/artifacts/caches, print them, or enable debug tracing. When switching an existing job, check inherited and job-level definitions as well; do not leave both the old direct key and its new file key active. [GitLab file-type variables](https://docs.gitlab.com/ci/variables/#use-file-type-cicd-variables).

Routine CI uses fictional data and mocked provider responses only. No job, deployment, GitLab variable setting, or money-movement capability is enabled by this configuration contract.
