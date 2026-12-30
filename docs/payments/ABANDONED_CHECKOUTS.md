# Unpaid checkout expiration policy — v1

This is a local checkout-lifecycle policy, not cancellation of a Razorpay order, a refund, proof that an order can never be paid, or a financial write-off.

## Eligibility

A checkout becomes eligible after **24 hours** from BOTH its immutable database creation time and its recorded purchase creation time. Age alone never expires it. Version: `unpaid-checkout-24h-v1`.

Only a bound Live purchase in `created` state may be newly classified. The verified production service and merchant must match the purchase, owner, receipt, amount, INR currency and provider order. `creating`, `creation_uncertain`, `pending`, `refund_pending`, `manual_review` and all other states remain in ordinary reconciliation. Test orders are not expired by this mechanism.

The operator uses the existing Live credential to make three GETs: order, order payments collection, then order again. Both order reads must show `created`, zero attempts, zero amount paid, the full amount due and exact identifiers/receipt/amount/currency. The collection must explicitly have `entity=collection`, `count=0` and an empty `items` array. Missing fields, timeouts, errors, attempted/authorized/captured/failed/refunded payments or inconsistent amounts fail closed. No stored previous provider result is reused. Evidence must be at most **60 seconds** old from the first provider read to the locked database check.

The local record must have no payment identifier, fulfillment, review reason, refunds or applied credit. There must be **no credit-ledger history at all** for the purchase, including zero-value entries or reversals. Every unprocessed Live webhook blocks classification, even if its order is not yet resolved.

## Mutation and concurrency

`scripts/reconcile-abandoned-checkouts.js` defaults to dry-run and makes no writes. `--apply --confirm-service=<actual service ID>` also requires already-paused new starts and new orders. The command never pauses production itself.

The transaction rechecks and holds shared locks on both maintenance switches through commit, then locks the user, existing credit account and purchase in the same order as payment settlement. No network call runs inside the transaction. The verified snapshot must still match, evidence must still be fresh and local ledger/inbox checks must still be empty. Then only purchase JSON changes: `status=abandoned` plus an appended `checkoutReconciliation.events` observation. Order/payment IDs, receipt, amount, database timestamps, ledger, credit balances and all other financial records stay intact. Simultaneous reconciliations produce one observation; concurrent settlement cannot be overwritten.

Apply scans at most 100 oldest eligible `created` rows per invocation; already-classified rows are not reselected. `hasMore` means another bounded invocation may be needed. If `blocked>0`, stop and diagnose rather than blindly looping. No new worker or paid infrastructure is added.

## Late payments and checkout recovery

Razorpay orders are not invalidated by this local marker. A user with an old checkout may pay after verification. Provider and PostgreSQL cannot form an atomic transaction: a new attempt can begin after the last GET. Safety comes from keeping identifiers and normal payment recovery intact, not claiming that race is impossible.

Signed delayed webhooks, ordinary status checks and verified checkout callbacks still reach the same order and existing locked/idempotent settlement code. Capture grants exactly once; authorized payments block; refunds use existing reversal rules. The new repository appends a late-payment audit observation when leaving `abandoned`. The old release retains the original observation and can also settle it. Duplicate events and callback/worker races do not create another grant.

The browser shows an expired **checkout**, never successful payment or granted credit. Before enabling a new checkout for an old reference, the authenticated status endpoint reconciles ordinary payment state and freshly verifies an empty provider order. A provider outage or new attempt stops replacement. A new order needs an explicit user action; expiration never creates one automatically. This does not assert that different legitimate orders represent the same purchase: paying two different orders remains two existing purchases, each with its own idempotent settlement.

## Strict deployment gate

`readPaymentDrain()` includes `abandoned` records and rechecks their audited provenance, scope, ledger/inbox and current provider state on **every strict preflight**. An abandonment marker, stale receipt, previous successful preflight or age alone cannot clear the guard. Missing verification or a new attempt fails closed. Genuine outstanding purchases, refunds, uncertain transactions and manual-review states continue blocking. Starts/orders must be paused; all reservations, active sessions, pending reports, both inboxes and migration/identity checks still have to pass. No analytics-only exception is used.

Read-only `production-control status` is a convenience summary using its legacy status list. It is not sufficient release approval; use the new strict preflight, including for a schema-retaining rollback.

## Sources and limitations

Razorpay documents created/attempted/paid order states and order/payment collection reads:
- https://razorpay.com/docs/payments/orders
- https://razorpay.com/docs/api/orders
- https://razorpay.com/docs/webhooks/setup-edit-payments

The 24-hour local policy is InterviewKite's conservative operational policy, not a Razorpay expiry promise. Provider documentation describes bounded webhook retries, so monitor inbox/provider delivery and retain order recovery. This change does not repair disabled provider webhooks automatically.

No production records were classified while implementing or testing this policy. All automated provider responses and payments are synthetic. Deployment needs separate approval and fresh production evidence.
