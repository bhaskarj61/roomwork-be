-- Additive, isolated Razorpay Test purchase records. No card data or webhook bodies.
CREATE TABLE test_payment_purchases (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  idempotency_key text NOT NULL,
  receipt text NOT NULL UNIQUE,
  staging_id text NOT NULL,
  provider_order_id text UNIQUE,
  provider_payment_id text UNIQUE,
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, idempotency_key)
);
CREATE INDEX test_payment_purchases_owner_idx ON test_payment_purchases(user_id,created_at);
CREATE TABLE test_payment_events (
  event_id text PRIMARY KEY,
  kind text NOT NULL,
  payment_id text NOT NULL,
  body_digest text NOT NULL,
  processed boolean NOT NULL DEFAULT false,
  received_at timestamptz NOT NULL DEFAULT now()
);
-- Operations can pause new Test orders without restarting the interview process.
CREATE TABLE test_payment_runtime (
  staging_id text PRIMARY KEY,
  new_orders_paused boolean NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);
