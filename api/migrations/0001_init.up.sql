CREATE TABLE users (
  id            uuid PRIMARY KEY,
  email         text NOT NULL,
  display_name  text NOT NULL,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_email_key UNIQUE (email),
  CONSTRAINT users_email_lowercase CHECK (email = lower(email))
);

CREATE TABLE institutions (
  id               uuid PRIMARY KEY,
  user_id          uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  provider         text NOT NULL,
  provider_item_id text NOT NULL,
  name             text NOT NULL,
  status           text NOT NULL DEFAULT 'connected',
  credential_ref   text NOT NULL,
  last_synced_at   timestamptz NOT NULL DEFAULT now(),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT institutions_provider_check
    CHECK (provider IN ('plaid', 'mx', 'finicity', 'tink', 'truelayer', 'akoya')),
  CONSTRAINT institutions_status_check CHECK (status IN ('connected', 'needs_reconnect')),
  CONSTRAINT institutions_user_provider_item_key UNIQUE (user_id, provider, provider_item_id)
);

CREATE INDEX institutions_user_id_idx ON institutions (user_id);
CREATE INDEX institutions_provider_item_idx ON institutions (provider, provider_item_id);

CREATE TABLE accounts (
  id                  uuid PRIMARY KEY,
  institution_id      uuid NOT NULL REFERENCES institutions (id) ON DELETE CASCADE,
  user_id             uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  provider_account_id text NOT NULL,
  name                text NOT NULL,
  mask                text,
  type                text NOT NULL,
  balance             numeric(18, 2) NOT NULL DEFAULT 0,
  available_balance   numeric(18, 2),
  routing_mask        text,
  last_synced_at      timestamptz NOT NULL DEFAULT now(),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT accounts_type_check CHECK (
    type IN ('checking', 'savings', 'credit_card', 'loan', 'investment', 'retirement', 'crypto', 'wallet')
  ),
  CONSTRAINT accounts_institution_provider_account_key UNIQUE (institution_id, provider_account_id)
);

CREATE INDEX accounts_user_id_idx ON accounts (user_id);
CREATE INDEX accounts_institution_id_idx ON accounts (institution_id);

CREATE TABLE transactions (
  id                      uuid PRIMARY KEY,
  account_id              uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  user_id                 uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  provider_transaction_id text NOT NULL,
  date                    date NOT NULL,
  description             text NOT NULL,
  category                text NOT NULL DEFAULT 'Uncategorized',
  amount                  numeric(18, 2) NOT NULL,
  status                  text NOT NULL DEFAULT 'posted',
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transactions_status_check CHECK (status IN ('posted', 'pending')),
  CONSTRAINT transactions_account_provider_txn_key UNIQUE (account_id, provider_transaction_id)
);

CREATE INDEX transactions_account_date_idx ON transactions (account_id, date DESC, id DESC);
CREATE INDEX transactions_user_date_idx ON transactions (user_id, date);

CREATE TABLE analytics_snapshots (
  id            uuid PRIMARY KEY,
  user_id       uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  snapshot_date date NOT NULL,
  net_worth     numeric(18, 2) NOT NULL,
  assets        numeric(18, 2) NOT NULL,
  liabilities   numeric(18, 2) NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT analytics_snapshots_user_date_key UNIQUE (user_id, snapshot_date)
);
