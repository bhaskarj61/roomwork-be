# First release and rollback — approval required, not executed

This runbook does not authorise a deployment or a production mutation. The implementation/review packet contains the exact API and Web commits and bootstrap archive digest. Keep original and Signature worktrees separate. No additional infrastructure is required.

## Why a bootstrap is necessary

The old strict release guard correctly blocks every `created` purchase, indefinitely, including an old checkout that nobody attempted. It cannot approve deploying the new state machine first. Do not change that record to `failed`, delete it or use `--additive-analytics`.

The reviewed sidecar reconciler works against the **old schema while the old service stays running**. It loads identity/database/runtime validation from the currently running checkout. After fresh provider verification it records a durable, audited local checkout expiration. Run the new strict checker from the sidecar as well as the old guard; the new checker understands this status and re-verifies the provider. The old status-count summary alone must never authorise this release.

## Preconditions, before requesting the maintenance window

1. Reconfirm the actual healthy Render release, service identity/start command, database target and rollback target. Prior read-only evidence identified API `54b92032d6e505dbf28af8e23ce49734ed5bdfbc`, Web `425727eb3ffcb4d75e8daf9b3e0458f6fe8860df`, build `interviewkite-20261228-google-ads-425727eb3ffc`. Those are historical observations, not a fresh production verification in this pass. If changed, stop and reassess compatibility.
2. Complete the previously pending founder voice acceptance on the stabilization candidate if not already done. This repair made no paid calls or hardware tests and does not waive that gate.
3. Verify a fresh completed production backup/export and PITR availability. Perform an authorised isolated restore/readback using matching migration checksums and purchase/ledger/account counts. Keep exports outside this review ZIP. Previous backup listings do not prove a current restore works. No production restore or rollback of financial data is authorised.
4. Verify provider webhook delivery remains enabled, application workers healthy, and all Test/Live inboxes and delayed captures/refunds understood. Inspect provider order/payments read-only; no manual capture/refund/replay/credit operation is part of this procedure. A provider error or any financial discrepancy is a stop condition.
5. Check the exact reviewed bootstrap archive SHA256 and source commit. Extract it to a temporary directory in the existing service, not over its checkout. It contains candidate source/scripts/migrations/compiled frontend only. Link the currently installed `node_modules` into that temporary directory. Do not install new provider dependencies or copy credentials into the archive. Run with the service's existing environment, Node 24 and **current checkout as working directory**.

## Commands inside the existing service, AFTER approval

`REPAIR_ROOT` below is the extracted verified directory. Do not print secrets. Do not persist environment edits. The service's actual startup uses a process-scoped service-ID binding; keep it on every command.

```sh
REPAIR_ROOT=/tmp/interviewkite-abandoned-reviewed
ROOMWORK_PRODUCTION_SERVICE_ID="$RENDER_SERVICE_ID" node scripts/production-control.js status
# Read-only dry run, current working directory is the running checkout:
ROOMWORK_PRODUCTION_SERVICE_ID="$RENDER_SERVICE_ID" node "$REPAIR_ROOT/scripts/reconcile-abandoned-checkouts.js"
```

Require explicit renewed approval for the window and for applying the reviewed audited expiration policy to only provider-confirmed eligible orders. Then:

```sh
ROOMWORK_PRODUCTION_SERVICE_ID="$RENDER_SERVICE_ID" node scripts/production-control.js pause
ROOMWORK_PRODUCTION_SERVICE_ID="$RENDER_SERVICE_ID" node scripts/production-control.js pause-orders
ROOMWORK_PRODUCTION_SERVICE_ID="$RENDER_SERVICE_ID" node "$REPAIR_ROOT/scripts/reconcile-abandoned-checkouts.js" --apply --confirm-service="$RENDER_SERVICE_ID"
```

This pauses only **new** starts/orders using existing controls. Keep the service, Google login, pages, existing calls/reports, confirmation and webhook processing running. The reconciler performs no financial/credit mutation and rechecks/locks both maintenance switches at each commit. Record the redacted summary. Stop on `blocked>0`, not an ad hoc database update. `hasMore=true` permits another bounded approved invocation after reviewing the last result; already-classified rows are not reselected.

Let existing customer work/recovery drain through supported handlers. Never interrupt a call or falsify expired reservations/reports to satisfy a deadline. Check all reserved rows, active sessions, pending reports, both inboxes, genuine payment/refund/manual-review/uncertain transactions. Freshly changed provider attempts must go through ordinary verified processing before release.

```sh
# Both strict checks, no analytics exception:
ROOMWORK_PRODUCTION_SERVICE_ID="$RENDER_SERVICE_ID" node scripts/payment-release-preflight.js
ROOMWORK_PRODUCTION_SERVICE_ID="$RENDER_SERVICE_ID" node "$REPAIR_ROOT/scripts/payment-release-preflight.js"
```

Require new strict `safe:true`, correct identity, matching applied checksums, no unknown migrations, stable purchase fingerprints between reads, zero genuine blockers and both switches paused. New preflight re-verifies every abandoned order on both passes. The historical old guard does not recognise `abandoned`; it is an additional check, never the authority for that state. If new check fails, **do not deploy**.

Deploy only the exact reviewed paired API/Web package through the established Render process. Preserve existing secrets, public approvals, Razorpay Live settings, balances/pricing, models/prompts and staging suspension. Use the package's matching `ROOMWORK_BUILD_ID` as reviewed release metadata, preserving the existing startup binding. This repair adds **no migration**. The starting stabilization candidate already contains **013_reliability.sql**; check the actual history and apply it only via existing `production-prepare.js` startup after strict readiness/backup checks. Do not reapply old SQL manually.

Verify the exact live commit/build, health, compiled assets, canonical host, public login/configuration, authorization, plans, checkout/status, reports/history/settings and webhook route/worker availability read-only. Do not initiate a new order/call, consume allowance, insert fake analytics or replay Live events. Inspect existing records read-only and compare recorded balance/ledger counts, accounting for legitimate events during the window.

Only once all agreed gates pass:

```sh
ROOMWORK_PRODUCTION_SERVICE_ID="$RENDER_SERVICE_ID" node scripts/production-control.js resume
ROOMWORK_PRODUCTION_SERVICE_ID="$RENDER_SERVICE_ID" node scripts/production-control.js resume-orders
ROOMWORK_PRODUCTION_SERVICE_ID="$RENDER_SERVICE_ID" node scripts/production-control.js status
```

Verify original public access and checkout availability return. Estimate **20–30 minutes after genuine customer work drains**. Active 15-minute interviews, report recovery/provider uncertainty or backup verification can extend it. Each eligible checkout costs three provider GETs for classification and three per strict inspection pass; no AI calls or new paid infrastructure. Do not promise a fixed interruption if genuine blockers remain.

## Rollback

Before changing anything, record the actual healthy release and matching build metadata. If the new release regresses, retain the pause on new starts/orders and keep normal settlement/webhooks online. Use the **reviewed new strict checker** for a schema-retaining rollback: the old checker may reject additive 013 history or ignore the new status. Never disable its validations or use the analytics exception.

Redeploy the recorded healthy API/Web with its matching build ID, all existing secrets/approvals, current financial data and additive migration history retained. Locally, the actual old production runtime and settlement modules accepted audited abandonment and late signed payment webhooks/callbacks exactly once, and the old runtime accepted schema 013. Old UI may show a conservative unresolved-checkout message until upgraded; it must not manufacture success or a second credit.

Do **not** undo abandonment by bulk resetting statuses, remove audit observations, delete a ledger row or restore an old database as routine rollback. Late payments remain tied to existing provider IDs. If a provider attempt arrives during any preflight, stop, allow ordinary processing and repeat strict checks after diagnosing. Reopen only after verification. Database disaster recovery is a separate approval because restoring stale financial data can lose legitimate payments.

## Exact approval to request

“Approve deploying the paired commits and build recorded in release.json to the existing InterviewKite production service; approve a new-start/new-order maintenance window, fresh backup/isolated-restore verification, and the reviewed sidecar reconciler's audited `abandoned` classification **only** for 24-hour-old Live orders freshly verified to have zero attempts, payments, amount paid and credit history. Preserve existing payment/webhook processing, public approvals and pricing; run both strict guards; retain current financial records and migration history on rollback; reopen only after all production checks pass.”

No refund, capture, order deletion, manual balance change, analytics-only exception or additional infrastructure is included. A backup/identity/provider/voice gate that cannot be satisfied remains a genuine blocker even after approval.
