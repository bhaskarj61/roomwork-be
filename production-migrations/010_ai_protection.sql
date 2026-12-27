-- Separate usage accounting: entitlement releases never delete provider usage.
CREATE TABLE ai_runtime_control(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),new_billable boolean NOT NULL DEFAULT true);
INSERT INTO ai_runtime_control VALUES(true,true);
CREATE TABLE ai_admissions(
 session_id text PRIMARY KEY REFERENCES credit_reservations(session_id),
 owner_id text NOT NULL REFERENCES users(id), day date NOT NULL,
 kind text NOT NULL CHECK(kind IN ('free','paid')),
 created_at timestamptz NOT NULL, setup_expires_at timestamptz NOT NULL,
 deadline timestamptz, closed_at timestamptz,
 legacy_admission boolean NOT NULL DEFAULT false,
 connection_attempts integer NOT NULL DEFAULT 0 CHECK(connection_attempts>=0),
 report_attempts integer NOT NULL DEFAULT 0 CHECK(report_attempts>=0),
 CHECK(deadline IS NULL OR deadline>=created_at)
);
CREATE INDEX ai_admissions_day ON ai_admissions(day,kind);
CREATE INDEX ai_admissions_owner ON ai_admissions(owner_id);
CREATE TABLE ai_operations(
 id text PRIMARY KEY,session_id text REFERENCES ai_admissions(session_id),owner_id text REFERENCES users(id),
 kind text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 state text NOT NULL CHECK(state IN ('pending','completed','failed','uncertain','rejected')),
 provider_usage jsonb
);
CREATE INDEX ai_operations_day ON ai_operations(created_at,kind);
CREATE TABLE ai_calls(
 id text PRIMARY KEY REFERENCES ai_operations(id),session_id text NOT NULL REFERENCES ai_admissions(session_id),
 provider_id text UNIQUE,deadline timestamptz NOT NULL,
 state text NOT NULL CHECK(state IN ('creating','active','closed','uncertain')),
 created_at timestamptz NOT NULL DEFAULT now(),closed_at timestamptz
);
CREATE UNIQUE INDEX ai_calls_one_open ON ai_calls(session_id) WHERE state<>'closed';
CREATE TABLE ai_voice_cache(
 cache_key text PRIMARY KEY,state text NOT NULL CHECK(state IN ('pending','ready','failed')),
 attempt_id text NOT NULL,updated_at timestamptz NOT NULL,audio bytea,
 CHECK((state='ready')=(audio IS NOT NULL))
);
CREATE TABLE ai_rate_windows(key text PRIMARY KEY,window_start timestamptz NOT NULL,count integer NOT NULL);
-- Existing admissions predate this ledger; prevent an old refunded free call
-- from becoming a second lifetime free admission. No customer credit mutation.
INSERT INTO ai_admissions(session_id,owner_id,day,kind,created_at,setup_expires_at,deadline,closed_at,legacy_admission)
SELECT r.session_id,r.user_id,(l.created_at AT TIME ZONE 'Asia/Kolkata')::date,
 CASE WHEN r.data->>'planId'='free_trial' THEN 'free' ELSE 'paid' END,
 l.created_at,l.created_at,l.created_at+make_interval(secs=>l.max_duration_seconds),now(),true
FROM production_interview_lifecycle l JOIN credit_reservations r ON r.session_id=l.session_id;
CREATE TABLE ai_start_requests(owner_id text NOT NULL REFERENCES users(id),request_key text NOT NULL,session_id text NOT NULL REFERENCES ai_admissions(session_id),response jsonb NOT NULL,PRIMARY KEY(owner_id,request_key));
