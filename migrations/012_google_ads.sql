-- Additive optional acquisition data; essential auth/payment/interview tables unchanged.
CREATE TABLE growth_acquisitions (
 owner_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 visit_id uuid NOT NULL REFERENCES growth_visits(id) ON DELETE CASCADE,
 registered_at timestamptz NOT NULL, expires_at timestamptz NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX growth_acquisition_visit ON growth_acquisitions(visit_id);
CREATE INDEX growth_acquisition_expiry ON growth_acquisitions(expires_at);
CREATE INDEX growth_paid_visits_time ON growth_visits(started_at,channel,campaign);
CREATE TABLE growth_ad_daily (
 campaign text NOT NULL CHECK(campaign IN ('ik_search_01','ik_frontend_01','ik_react_01','ik_backend_01','ik_fullstack_01')),
 reporting_date date NOT NULL,
 spend_paise bigint NOT NULL CHECK(spend_paise BETWEEN 0 AND 1000000000),
 impressions bigint NOT NULL CHECK(impressions BETWEEN 0 AND 1000000000),
 clicks bigint NOT NULL CHECK(clicks BETWEEN 0 AND 1000000000),
 recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(campaign,reporting_date)
);
