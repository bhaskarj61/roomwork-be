CREATE TABLE preparation_accounts (
 user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 data jsonb NOT NULL
);
CREATE TABLE user_feedback (
 id text PRIMARY KEY,
 user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 event_id text NOT NULL,
 data jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,event_id)
);
CREATE INDEX user_feedback_created_idx ON user_feedback(created_at DESC);
