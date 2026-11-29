# Migrations

Plain SQL, schema only. Files are `NNNN_name.up.sql` / `NNNN_name.down.sql`, applied in filename order by `scripts/migrate.cjs` and recorded in `schema_migrations`.

```
npm --prefix api run migrate           # apply pending
npm --prefix api run migrate:status    # applied / pending
npm --prefix api run migrate:rollback  # revert the latest
```

The connection string comes from `DATABASE_URL` (environment, otherwise `api/local.settings.json`).

The schema below is what the repositories in `src/services/repositories/` expect (snake_case columns;
the database service converts to and from camelCase automatically). See the collection-to-table
mapping in `src/services/database/collections.ts`.

| Table | Columns |
|-------|---------|
| `users` | `id uuid pk`, `email text unique not null` (lowercased), `display_name text not null`, `password_hash text not null`, `created_at timestamptz`, `updated_at timestamptz` |
| `institutions` | `id uuid pk`, `user_id uuid fk users on delete cascade`, `provider text` (plaid, mx, finicity, tink, truelayer, akoya), `provider_item_id text`, `name text`, `status text` (connected, needs_reconnect), `credential_ref text` (blob name), `last_synced_at timestamptz`, `created_at`, `updated_at`; unique `(user_id, provider, provider_item_id)` |
| `accounts` | `id uuid pk`, `institution_id uuid fk institutions on delete cascade`, `user_id uuid fk users on delete cascade`, `provider_account_id text`, `name text`, `mask text null`, `type text` (checking, savings, credit_card, loan, investment, retirement, crypto, wallet), `balance numeric(18,2)`, `available_balance numeric(18,2) null`, `routing_mask text null`, `last_synced_at timestamptz`, `created_at`, `updated_at`; unique `(institution_id, provider_account_id)` |
| `transactions` | `id uuid pk`, `account_id uuid fk accounts on delete cascade`, `user_id uuid fk users on delete cascade`, `provider_transaction_id text`, `date date`, `description text`, `category text`, `amount numeric(18,2)`, `status text` (posted, pending), `created_at`, `updated_at`; unique `(account_id, provider_transaction_id)`; index `(account_id, date desc, id desc)` and `(user_id, date)` |
| `analytics_snapshots` | `id uuid pk`, `user_id uuid fk users on delete cascade`, `snapshot_date date`, `net_worth numeric(18,2)`, `assets numeric(18,2)`, `liabilities numeric(18,2)`, `created_at`, `updated_at`; unique `(user_id, snapshot_date)` |

No seed data. Provider access tokens are never stored in these tables: they live in the private blob
container `provider-credentials` and `institutions.credential_ref` holds the blob name.
