# Google Ads acquisition reporting

First-party, optional consent only; no Ads conversion API/tags. Campaign allowlist is in src/growth/campaigns.js, byte-identical to the frontend and enforced by a regression test. Click IDs are inspected for presence only.

A visit starts when received by the server. New account attribution requires verified Google ownership and users.created_at >= visit.started_at, with account creation no later than the authenticated session. Existing users cannot be retroactively acquired. The owner primary key fixes one original eligible visit across all sources. No backfill of old accounts.

Campaign date filters select the original visit's IST landing date. Registration can cross midnight; the outcome window starts at actual registration and ends exclusively seven days later. Returning direct visits retain that source through account ownership, not a last-click reassignment. Cohorts mature only after seven days. Outcome steps are unique accounts, while existing operational totals count actual sessions and cash-period receipts separately.

First-time buyers use all available verified purchases, not just selected-period orders. Captures require payment/grant evidence; confirmed full refunds remove acquisitions unless another in-window net-positive purchase exists. Prior payers are excluded. Missing capture/refund evidence makes attributed revenue unavailable. No browser purchase event creates revenue.

Source/account links expire in at most 30 days (earlier browser expiry); cascades remove them on browser withdrawal or user deletion. Saved-data deletion removes optional ownership/acquisition links through the existing unlink hook. No permanent marketing identity, raw queries, click IDs or interview content stored.

Spend is actual paise, manually upserted by campaign/IST date. Missing campaign/days are unavailable, explicit zero is valid. Cost/ROAS figures require complete daily coverage for campaigns observed or recorded in the selection. Partial actual totals are labelled. Planned budgets never become actuals. Overall contribution subtracts complete advertising costs from the existing all-company cash-period contribution; no campaign AI allocation.

Migration 012_google_ads.sql is additive. Keep tables on code rollback. Existing migration checksums, payments, credits, AI and voice source are unchanged. Growth reads use existing concurrency, timeouts, repeatable-read snapshots and 50,000-row caps.
