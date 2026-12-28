# Google Ads acquisition reporting

First-party, optional consent only; no Ads conversion API/tags. Campaign allowlist is in src/growth/campaigns.js, byte-identical to the frontend and enforced by a regression test. Click IDs are inspected for presence only.

A visit starts when received by the server. New account attribution requires verified Google ownership and users.created_at >= visit.started_at, with account creation no later than the authenticated session. Existing users cannot be retroactively acquired. The owner primary key fixes one original eligible visit across all sources. No backfill of old accounts.

Campaign date filters select the original visit's IST landing date. Registration can cross midnight; the outcome window starts at actual registration and ends exclusively seven days later. Returning direct visits retain that source through account ownership, not a last-click reassignment. Cohorts mature only after seven days. Outcome steps are unique accounts, while existing operational totals count actual sessions and cash-period receipts separately.

First-time buyers use all available verified purchases, not just selected-period orders. Captures require payment/grant evidence; confirmed full refunds remove acquisitions unless another in-window net-positive purchase exists. Prior payers are excluded. Missing capture/refund evidence makes attributed revenue unavailable. No browser purchase event creates revenue.

Source/account links expire in at most 30 days (earlier browser expiry); cascades remove them on browser withdrawal or user deletion. Saved-data deletion removes optional ownership/acquisition links through the existing unlink hook. No permanent marketing identity, raw queries, click IDs or interview content stored.

Spend is actual paise, manually upserted by campaign/IST date. Missing campaign/days are unavailable, explicit zero is valid. Cost/ROAS figures require complete daily coverage for campaigns observed or recorded in the selection. Partial actual totals are labelled. Planned budgets never become actuals. Overall contribution subtracts complete advertising costs from the existing all-company cash-period contribution; no campaign AI allocation.

Migration 012_google_ads.sql is additive. Keep tables on code rollback. Existing migration checksums, payments, credits, AI and voice source are unchanged. Growth reads use existing concurrency, timeouts, repeatable-read snapshots and 50,000-row caps.

## Additive analytics deployment with an unused checkout

Default `production-control.js status` and `payment-release-preflight.js` retain strict draining. A `created` checkout remains outstanding; it is never relabelled, expired, deleted or reconciled by the release scripts.

For this reviewed analytics-only release, use `node scripts/payment-release-preflight.js --additive-analytics`. This explicit profile allows only unapplied migration `012_google_ads.sql` (or none on re-verification). New starts and new orders must be paused, with no reserved/active sessions, pending reports or pending webhook inbox rows. All other pending migrations fail closed.

A Live `created` order can be nonblocking only if at least 30 minutes old, correctly bound to this service/merchant, with no payment, grant, refund or credit-ledger history, and fresh read-only Razorpay order AND complete payment-collection responses confirm `created`, attempts 0, paid 0, full amount due and an empty collection. Age alone is never sufficient. Missing fields, mismatches, network failures, attempted/authorized/failed/captured/refunded payments, unknown creation, manual review and Test orders remain blocking. Purchase fingerprints and pending inbox counts are rechecked after provider reads.

This profile is appropriate only when payment schemas, prices, settlement, recovery, webhook and credit code remain identical to the previous deployed release. The approved 012 migration only adds Growth data. Existing orders stay usable: pausing NEW orders does not pause status, signed webhook acceptance or durable inbox processing. A later legitimate payment on the historical order still grants once, including across restart; isolated PostgreSQL regression verifies this. No proof can promise that an unpaid checkout will never be paid later; backward compatibility, not order cancellation, makes the additive deployment safe.

Record redacted provider evidence and backup readiness immediately before the release. Restore the prior starts/orders switches after health and migration verification. Code rollback: deploy API `5281a3bbfe32337f5941ee4a9341fe6788569ea7` with its paired build ID `interviewkite-20261228-growth-3c2f3f97ed44`; retain 012 tables and all customer/payment data. Never restore an old DB over new payments merely to roll back code.
