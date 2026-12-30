-- Necessary reliability metadata, separate from optional acquisition measurement.
-- No historical backfill; no balances, payment records or reports are changed.
CREATE TABLE interview_reliability (
 owner_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 scope text NOT NULL CHECK(length(scope)<=100),
 session_id text,
 kind text NOT NULL CHECK(length(kind)<=40),
 occurred_at timestamptz NOT NULL,
 received_at timestamptz NOT NULL DEFAULT now(),
 source text NOT NULL CHECK(source IN ('browser','service')),
 PRIMARY KEY(owner_id,scope,kind)
);
CREATE INDEX reliability_session ON interview_reliability(session_id,occurred_at);
CREATE INDEX reliability_retention ON interview_reliability(received_at);
INSERT INTO growth_metadata(key,value) VALUES('reliability_started_at',now());
