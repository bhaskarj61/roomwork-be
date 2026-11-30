CREATE TABLE users (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE CHECK (email <> ''),
  google_sub text UNIQUE,
  password_hash text,
  password_salt text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE auth_sessions (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_sessions_expiry_idx ON auth_sessions(expires_at);
CREATE INDEX auth_sessions_user_idx ON auth_sessions(user_id);
CREATE TABLE google_auth_challenges (
  nonce_hash text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
CREATE INDEX google_auth_challenges_expiry_idx ON google_auth_challenges(expires_at);
CREATE TABLE data_imports (
  name text PRIMARY KEY,
  completed_at timestamptz NOT NULL DEFAULT now(),
  counts jsonb NOT NULL
);
