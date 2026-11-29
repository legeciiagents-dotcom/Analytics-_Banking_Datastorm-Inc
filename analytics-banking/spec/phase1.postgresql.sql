-- Non-production design candidate. Never apply to an existing database.
-- RLS policies, trusted request context, retention jobs, migration and rollback are gates.
BEGIN;
CREATE SCHEMA analytics_spec;
SET LOCAL search_path = analytics_spec, pg_catalog;
CREATE TABLE subject (
  tenant_id uuid NOT NULL, subject_id uuid NOT NULL, created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, subject_id)
);
CREATE TABLE consent (
  tenant_id uuid NOT NULL, subject_id uuid NOT NULL, consent_id uuid NOT NULL,
  institution_key text NOT NULL, notice_version text NOT NULL, notice_sha256 text NOT NULL CHECK (notice_sha256 ~ '^[0-9a-f]{64}$'),
  permissions jsonb NOT NULL CHECK (jsonb_typeof(permissions) = 'array'),
  policy_ref text NOT NULL, generation bigint NOT NULL CHECK (generation > 0),
  granted_at timestamptz NOT NULL, expires_at timestamptz, revoked_at timestamptz,
  CHECK (expires_at IS NULL OR expires_at > granted_at),
  CHECK (revoked_at IS NULL OR revoked_at >= granted_at),
  PRIMARY KEY (tenant_id, subject_id, consent_id),
  FOREIGN KEY (tenant_id, subject_id) REFERENCES subject ON DELETE CASCADE
);
CREATE TABLE consent_event (
  tenant_id uuid NOT NULL, subject_id uuid NOT NULL, consent_id uuid NOT NULL, event_id uuid NOT NULL,
  generation bigint NOT NULL CHECK (generation > 0), event_type text NOT NULL CHECK (event_type IN ('grant','modify','expire','revoke')),
  occurred_at timestamptz NOT NULL, notice_sha256 text NOT NULL CHECK (notice_sha256 ~ '^[0-9a-f]{64}$'),
  actor_class text NOT NULL CHECK (actor_class IN ('subject','policy_worker','privacy_worker')),
  PRIMARY KEY (tenant_id, subject_id, event_id),
  UNIQUE (tenant_id, subject_id, consent_id, generation),
  FOREIGN KEY (tenant_id, subject_id, consent_id) REFERENCES consent ON DELETE CASCADE
);
CREATE TABLE connection (
  tenant_id uuid NOT NULL, subject_id uuid NOT NULL, connection_id uuid NOT NULL, consent_id uuid NOT NULL,
  provider text NOT NULL CHECK (provider IN ('fixture','plaid','mx','finicity')),
  provider_ref_digest text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending','active','reconnect_required','disconnected')),
  removal_status text CHECK (removal_status IN ('pending','confirmed')),
  PRIMARY KEY (tenant_id,subject_id,connection_id),
  UNIQUE (tenant_id,subject_id,provider,provider_ref_digest),
  FOREIGN KEY (tenant_id,subject_id,consent_id) REFERENCES consent ON DELETE CASCADE
);
CREATE TABLE account (
  tenant_id uuid NOT NULL, subject_id uuid NOT NULL, connection_id uuid NOT NULL, account_id uuid NOT NULL,
  provider_ref_digest text NOT NULL, account_type text NOT NULL CHECK (account_type IN ('checking','savings','credit_card')),
  currency char(3) NOT NULL CHECK (currency = 'USD'), observed_at timestamptz, available_cents bigint,
  PRIMARY KEY (tenant_id,subject_id,connection_id,account_id),
  UNIQUE (tenant_id,subject_id,connection_id,provider_ref_digest),
  FOREIGN KEY (tenant_id,subject_id,connection_id) REFERENCES connection ON DELETE CASCADE
);
CREATE TABLE transaction_row (
  tenant_id uuid NOT NULL, subject_id uuid NOT NULL, connection_id uuid NOT NULL, account_id uuid NOT NULL,
  transaction_id uuid NOT NULL, provider_ref_digest text NOT NULL, effective_date date NOT NULL,
  cents bigint NOT NULL, status text NOT NULL CHECK (status IN ('pending','posted')), category text,
  PRIMARY KEY (tenant_id,subject_id,connection_id,transaction_id),
  UNIQUE (tenant_id,subject_id,connection_id,provider_ref_digest),
  FOREIGN KEY (tenant_id,subject_id,connection_id,account_id) REFERENCES account ON DELETE CASCADE
);
CREATE INDEX transaction_owner_date ON transaction_row (tenant_id,subject_id,effective_date DESC,connection_id,transaction_id);
CREATE INDEX transaction_account_date ON transaction_row (tenant_id,subject_id,connection_id,account_id,effective_date DESC,transaction_id);
CREATE TABLE sync_checkpoint (
  tenant_id uuid NOT NULL, subject_id uuid NOT NULL, connection_id uuid NOT NULL,
  encrypted_cursor bytea, grant_generation bigint NOT NULL CHECK (grant_generation > 0),
  history_state text NOT NULL CHECK (history_state IN ('unknown','pending','partial','complete')),
  coverage_from date, coverage_to date, synced_at timestamptz,
  CHECK (coverage_to IS NULL OR coverage_from IS NULL OR coverage_to >= coverage_from),
  PRIMARY KEY (tenant_id,subject_id,connection_id),
  FOREIGN KEY (tenant_id,subject_id,connection_id) REFERENCES connection ON DELETE CASCADE
);
CREATE TABLE provenance_record (
  tenant_id uuid NOT NULL, subject_id uuid NOT NULL, record_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('observation','computation','output')),
  version text NOT NULL, input_digest text, occurred_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id,subject_id,record_id),
  FOREIGN KEY (tenant_id,subject_id) REFERENCES subject ON DELETE CASCADE
);
CREATE TABLE provenance_edge (
  tenant_id uuid NOT NULL, subject_id uuid NOT NULL, from_id uuid NOT NULL, to_id uuid NOT NULL,
  relation text NOT NULL, CHECK (from_id <> to_id),
  PRIMARY KEY (tenant_id,subject_id,from_id,to_id,relation),
  FOREIGN KEY (tenant_id,subject_id,from_id) REFERENCES provenance_record ON DELETE CASCADE,
  FOREIGN KEY (tenant_id,subject_id,to_id) REFERENCES provenance_record ON DELETE CASCADE
);
CREATE INDEX provenance_reverse ON provenance_edge (tenant_id,subject_id,to_id,from_id);
COMMIT;
