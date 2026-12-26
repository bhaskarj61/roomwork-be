-- Additive only. Old events have no trusted scope. Never claim them implicitly.
ALTER TABLE live_payment_events
  ADD COLUMN receiver_scope text,
  ADD COLUMN refund_id text,
  ADD COLUMN attempt_count integer NOT NULL DEFAULT 0,
  ADD COLUMN next_attempt_at timestamptz,
  ADD COLUMN last_failure text;
CREATE INDEX live_payment_due_idx
  ON live_payment_events (receiver_scope, next_attempt_at, event_id)
  WHERE NOT processed AND next_attempt_at IS NOT NULL;
CREATE INDEX live_payment_pending_refund_idx
  ON live_payment_events (receiver_scope, payment_id)
  WHERE NOT processed AND kind IN ('refund.created','refund.processed');
