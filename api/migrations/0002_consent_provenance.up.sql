-- Consent ledger and provenance chain (design: DS-TRU-03 / DS-TRU-04 / DS-PRV-02 drafts).

CREATE TABLE consents (
  id                 uuid PRIMARY KEY,
  user_id            uuid NOT NULL REFERENCES users (id),
  purpose            text NOT NULL,
  scopes             text[] NOT NULL,
  providers          text[] NOT NULL,
  disclosure_version text NOT NULL,
  disclosure_hash    text NOT NULL,
  granted_at         timestamptz NOT NULL DEFAULT now(),
  revoked_at         timestamptz,
  CONSTRAINT consents_purpose_check
    CHECK (purpose IN ('account_aggregation_read_only', 'ai_assistant_analysis')),
  CONSTRAINT consents_scopes_check
    CHECK (cardinality(scopes) > 0 AND scopes <@ ARRAY['balances', 'transactions', 'net_worth', 'holdings']),
  CONSTRAINT consents_providers_check
    CHECK ((purpose = 'ai_assistant_analysis' OR cardinality(providers) > 0)
           AND providers <@ ARRAY['plaid', 'mx', 'finicity', 'tink', 'truelayer', 'akoya'])
);

CREATE INDEX consents_user_idx ON consents (user_id, granted_at DESC);
CREATE UNIQUE INDEX consents_one_active_per_purpose_idx ON consents (user_id, purpose) WHERE revoked_at IS NULL;

-- A consent row is evidence: it can never be deleted or edited, except for a one-time revocation stamp.
CREATE FUNCTION consents_guard() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'consents rows cannot be deleted';
  END IF;
  IF OLD.revoked_at IS NOT NULL
     OR NEW.revoked_at IS NULL
     OR (NEW.id, NEW.user_id, NEW.purpose, NEW.scopes, NEW.providers, NEW.disclosure_version,
         NEW.disclosure_hash, NEW.granted_at)
        IS DISTINCT FROM
        (OLD.id, OLD.user_id, OLD.purpose, OLD.scopes, OLD.providers, OLD.disclosure_version,
         OLD.disclosure_hash, OLD.granted_at) THEN
    RAISE EXCEPTION 'consents rows are append-only; only a one-time revocation is allowed';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER consents_guard_trigger
  BEFORE UPDATE OR DELETE ON consents
  FOR EACH ROW EXECUTE FUNCTION consents_guard();

CREATE TABLE provenance_events (
  id             uuid PRIMARY KEY,
  seq            bigint GENERATED ALWAYS AS IDENTITY,
  schema_version text NOT NULL,
  event_type     text NOT NULL,
  actor          text NOT NULL,
  occurred_at    timestamptz NOT NULL,
  subject_type   text NOT NULL,
  subject_id     text NOT NULL,
  user_id        uuid NOT NULL REFERENCES users (id),
  predecessor_id uuid REFERENCES provenance_events (id),
  digest         text NOT NULL,
  correction_of  uuid REFERENCES provenance_events (id),
  details        jsonb NOT NULL DEFAULT '{}'::jsonb,
  recorded_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT provenance_events_digest_check CHECK (digest ~ '^[0-9a-f]{64}$')
);

CREATE UNIQUE INDEX provenance_events_seq_idx ON provenance_events (seq);
CREATE INDEX provenance_events_user_seq_idx ON provenance_events (user_id, seq DESC);
-- Exactly one successor per event keeps each user's chain linear.
CREATE UNIQUE INDEX provenance_events_predecessor_idx ON provenance_events (predecessor_id)
  WHERE predecessor_id IS NOT NULL;

CREATE FUNCTION provenance_events_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'provenance_events is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER provenance_events_immutable_trigger
  BEFORE UPDATE OR DELETE ON provenance_events
  FOR EACH ROW EXECUTE FUNCTION provenance_events_immutable();
