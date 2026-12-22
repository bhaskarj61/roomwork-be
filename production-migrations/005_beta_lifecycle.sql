-- Production-only additive migration. No transcript, audio or resume retention.
CREATE TABLE production_beta_control (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 new_starts boolean NOT NULL DEFAULT false
);
INSERT INTO production_beta_control(singleton,new_starts) VALUES (true,false);
CREATE TABLE production_interview_lifecycle (
 session_id text PRIMARY KEY REFERENCES credit_reservations(session_id) ON DELETE CASCADE,
 owner_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 role text NOT NULL,
 level text NOT NULL,
 save_progress boolean NOT NULL CHECK (save_progress),
 max_duration_seconds integer NOT NULL CHECK (max_duration_seconds=240),
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL,
 worker_id text NOT NULL,
 state text NOT NULL DEFAULT 'active' CHECK (state IN ('active','interrupted','completed','released'))
);
CREATE INDEX production_lifecycle_owner ON production_interview_lifecycle(owner_id);
