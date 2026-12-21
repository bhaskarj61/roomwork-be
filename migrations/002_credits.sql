CREATE TABLE credit_accounts (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  account jsonb NOT NULL
);
CREATE TABLE credit_reservations (
  session_id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES credit_accounts(user_id) ON DELETE CASCADE,
  data jsonb NOT NULL
);
CREATE INDEX credit_reservations_user_idx ON credit_reservations(user_id);
CREATE TABLE credit_ledger (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES credit_accounts(user_id) ON DELETE CASCADE,
  data jsonb NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX credit_ledger_user_idx ON credit_ledger(user_id);
