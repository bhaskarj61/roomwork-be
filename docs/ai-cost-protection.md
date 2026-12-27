# Production AI protection

Production-only; all Phase 1A/B/C switches remain off. Preserve the native Alex settings.

Defaults: ROOMWORK_AI_FREE_DAILY=20, ROOMWORK_AI_PAID_DAILY=10, ROOMWORK_AI_CONCURRENT=3, ROOMWORK_AI_PAID_RESERVED=1, ROOMWORK_AI_CONNECTION_ATTEMPTS=2, ROOMWORK_AI_REPORT_ATTEMPTS=2, ROOMWORK_AI_SAMPLE_GENERATIONS_DAILY=2. Validation lives in src/ai-protection/config.js. IST day boundaries. No entitlement balance is reset by a limit change.

Lifetime free admissions persist after a release. Atomic credit reservation and usage admission share a PostgreSQL transaction. A setup-only abandoned admission is conservatively counted, not automatically replenished.

Initial/reconnected WebRTC calls require ownership and an active reservation. No reusable browser credential in production. Reconnect ends the previous owned call and retains the first deadline. Answer/reconnect time is 240/900 seconds. An additional bounded 25-second transport-only closing window matches the existing browser graceful-close fallback; closing calls retain concurrency slots. At defaults: 230 admitted minutes plus at most 12.5 closing minutes per IST day, excluding setup/failure uncertainties. Not a monetary spending cap.

Uncertain call creation with no returned provider ID holds all new work; no automatic new call is issued. Unknown upstream calls and provider/host outages cannot be guaranteed terminated. Real WebRTC audio/timing must be verified privately before public launch. A pending sample left by a crash holds generation instead of retrying indefinitely.

Reports use existing durable claims and recovery, with at most two provider attempts. Completed reports are reused; legacy admissions are marked explicitly without inventing historical token/connection usage. New order holds include outstanding orders and unconsumed credits; existing idempotent purchase recovery and signed webhooks do not depend on new AI admission.

In the production Render Shell, export ROOMWORK_PRODUCTION_SERVICE_ID="$RENDER_SERVICE_ID". Use node scripts/ai-protection-control.js status|pause|resume for NEW billable work. Use node scripts/production-control.js status|pause|resume|pause-orders|resume-orders for existing start/order controls. Pause orders first; preserve webhook reconciliation and existing report completion. Resume orders last after confirming delivery capacity.

Only set ROOMWORK_TRUSTED_PROXY_CIDRS to explicitly verified proxy ranges. Default socket-peer limits never trust arbitrary X-Forwarded-For. Shared-network limits are secondary to authenticated account limits.

Actual report provider usage is retained where supplied. Native WebRTC browser usage events are not trusted financial accounting. No invented token or rupee figures.
