-- Additive optional measurement. Essential account, payment and AI tables untouched.
CREATE TABLE growth_browsers (
 id uuid PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
 first_channel text NOT NULL, latest_channel text NOT NULL, first_page text NOT NULL,
 campaign text NOT NULL DEFAULT 'none', medium text NOT NULL DEFAULT 'none'
);
CREATE INDEX growth_browser_expiry ON growth_browsers(expires_at);
CREATE TABLE growth_visits (
 id uuid PRIMARY KEY, browser_id uuid NOT NULL REFERENCES growth_browsers(id) ON DELETE CASCADE,
 started_at timestamptz NOT NULL DEFAULT now(), last_at timestamptz NOT NULL DEFAULT now(),
 channel text NOT NULL, page text NOT NULL, campaign text NOT NULL, medium text NOT NULL
);
CREATE INDEX growth_visits_time ON growth_visits(started_at);
CREATE TABLE growth_events (
 id uuid PRIMARY KEY, browser_id uuid NOT NULL REFERENCES growth_browsers(id) ON DELETE CASCADE,
 visit_id uuid NOT NULL REFERENCES growth_visits(id) ON DELETE CASCADE,
 kind text NOT NULL, page text NOT NULL, action text, occurred_at timestamptz NOT NULL, received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX growth_events_kind_time ON growth_events(kind,occurred_at);
CREATE INDEX growth_events_visit ON growth_events(visit_id,occurred_at);
CREATE TABLE growth_owner_links (
 visit_id uuid PRIMARY KEY REFERENCES growth_visits(id) ON DELETE CASCADE,
 owner_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 linked_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
 signin_kind text NOT NULL CHECK(signin_kind IN ('new','returning')), auth_session_hash text NOT NULL
);
CREATE INDEX growth_links_owner ON growth_owner_links(owner_id,expires_at);
CREATE INDEX growth_links_expiry ON growth_owner_links(expires_at);
CREATE TABLE growth_cost_periods (
 start_date date NOT NULL, end_date date NOT NULL, ai_paise bigint NOT NULL CHECK(ai_paise>=0),
 fees_paise bigint NOT NULL CHECK(fees_paise>=0), ai_usd_cents bigint, inr_per_usd numeric(10,4),
 recorded_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(start_date,end_date), CHECK(end_date>=start_date)
);
CREATE TABLE growth_metadata (key text PRIMARY KEY, value timestamptz NOT NULL);
INSERT INTO growth_metadata VALUES ('tracking_started_at',now());
