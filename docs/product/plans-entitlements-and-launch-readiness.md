# Roomwork plans, entitlements, and launch readiness

**Prepared:** 24 November 2026  
**Scope:** Prepare the free and future paid plans. Payment checkout is intentionally not implemented or enabled.

## Recommendation

Keep the current offer simple: let a signed-in user try one short interview, then offer a one-time interview, a five-interview pack, and (only after usage is measured) a monthly plan. Explain duration and included feedback plainly. A 15-minute session is a **standard interview**, not a complete one-hour mock interview. Do not call it “full” or imply it simulates every round at a real company.

The attached prices are experiments, not validated willingness-to-pay. Keep all paid cards marked **Planned** and disabled until cost per completed session, report quality, retention, and refund rules are known. No payment gateway is needed for this preparatory work.

## What is implemented now

- The API owns a plan catalog: free trial, Starter, five-session Interview preparation, and monthly Pro.
- The site describes the free allowance as one 8-minute interview per signed-in local account. It does not call the allowance unlimited or anonymous.
- The three paid plans are visible as planned offers with checkout disabled; the page says the prices are estimates and no charge can be made.
- A user must sign in before starting. Starting reserves the free entitlement; successful report generation consumes it; leaving or a failed setup releases it. An abandoned reservation expires after 30 minutes.
- If realtime setup fails, the browser now waits for the release request and refreshes allowance status. If release cannot be confirmed, it tells the user the reservation may remain briefly instead of silently making the button appear broken.
- The free duration is currently also returned by the API and displayed in the browser. **This is not yet a secure server-side usage cap.** The browser timer can be bypassed; do not sell sessions or advertise a guaranteed cap until the server controls and meters the live session.

The free quota is per local account, not per verified person. Current authentication and plan storage use local development repositories; they are not production identity or a production billing ledger.

## Proposed offers and customer flow

| Offer | Draft price | Included use | How to describe it |
|---|---:|---|---|
| Free | ₹0 | One interview, up to 8 minutes | A short live interview preview with a concise debrief |
| Starter | ₹99 one time | One standard interview, up to 15 minutes | One role-track interview and evidence-based debrief |
| Interview preparation | ₹399 one time | Five standard interviews, up to 15 minutes each | Repeat interviews across frontend, backend, or full-stack; review progress |
| Pro | ₹699/month | Ten standard interviews, up to 15 minutes each | Monthly allowance with résumé-informed sessions and progress history |

The flow should remain: **choose a plan → sign in → see exact duration and included deliverables → start interview → receive debrief → see remaining allowance**. A failed connection must release its reservation, and only a successfully generated debrief should consume an interview. Explain what happens when a monthly allowance expires, whether unused sessions roll over, cancellation timing, and refunds before checkout opens.

For the monthly plan, decide now that included sessions reset on each billing period and do not roll over, unless customer research supports rollover. Show the renewal date and cancellation state beside the remaining sessions. Never quietly auto-renew a one-time pack.

### Pricing sanity check

At ₹699 for ten sessions, gross revenue is ₹69.90 per session before taxes, payment processing, AI inference, report generation, hosting, support, and refunds. That leaves little room if voice sessions or reports are expensive. ₹99 for a 15-minute session is also not comparable to a competitor’s 45–60-minute mock. A current Indian competitor lists three free sessions and paid credits priced around ₹199 for one 45/60-minute interview (or two shorter interviews), ₹899 for five credits, and ₹1,499 for ten; its product, duration, and costs may differ, so this is only a reference point, not proof of market value.

Before committing prices, run real sessions and compute:

`contribution per purchase = net cash received − voice AI cost − report AI cost − hosting − payment fees/tax − refunds/support cost`

For each session, record provider-reported input/output audio and text usage, duration, report-model usage, role, outcome (completed/provider error), and estimated INR cost. Do not log audio, transcript, résumé text, or job-description text in analytics. Set a maximum provider spend per account/day and per session. Revisit prices after a small cohort uses the product; do not infer profitability from token estimates alone.

## Evidence and research notes

- OpenAI’s current Realtime pricing is token-based and differs by model and modality. The published table lists GPT-Realtime-2.1 audio at $32/1M input audio tokens and $64/1M output audio tokens (cached input is lower); Realtime mini is priced lower. The report model adds a separate cost. These rates can change, so check the live pricing page before launch. [OpenAI API pricing](https://developers.openai.com/api/docs/pricing?latest-pricing=ultrafast)
- Realtime conversations can grow more expensive over a long session because conversation history is included across turns; OpenAI recommends monitoring actual usage and optimizing voice/model choices. This is why a fixed ₹/session cannot be validated from duration alone. [Realtime voice latency and cost guide](https://developers.openai.com/api/docs/guides/voice-latency-cost?voice-api=realtime)
- OpenAI’s browser Realtime setup uses a short-lived client secret minted by the backend; the permanent API key stays on the server. Keep that boundary when adding a production deployment. [Realtime API guide](https://developers.openai.com/api/docs/guides/realtime)
- One visible India-facing comparator advertises a free allowance and paid interview credits with longer sessions. That suggests comparing packages by minutes, interview type, report detail, and repeat value—not just the number of “mocks.” It does not establish Roomwork’s conversion rate or ideal price. [Untiered pricing](https://untiered.tech/pricing)

Prices and provider rates above were reviewed on 24 November 2026. Recheck rates and terms before launch.

## Project structure to keep

Keep the browser app, API, and shared product definitions as separate layers. Keep product rules out of route handlers and payment-provider code.

```text
roomwork/
  interview-coach-web/             # browser UI, plan selection, interview, debrief
    app.js
    index.html
    styles.css
  interview-coach-api/             # HTTP/API boundary
    src/
      routes/                      # validate/authenticate HTTP requests
      application/                 # use cases and orchestration
      domain/                      # plan rules and entitlement invariants
      infrastructure/
        local/                     # local-only JSON/in-memory adapters
        postgres/                  # production adapters (to add before launch)
        openai/                    # Realtime and report provider adapters
    docs/
      product/plans-entitlements-and-launch-readiness.md
  shared/                          # API contracts/schema and plan identifiers (recommended)
```

### Responsibilities

- `domain/plans.js`: stable plan IDs, durations, credit quantities, billing-period semantics, feature IDs, and availability. Avoid plan rules duplicated in the frontend.
- `application/plan-service.js`: entitlement status, reservation, consumption, and release use cases. Keep provider/gateway SDKs out of this layer.
- `infrastructure/local-plan-repository.js`: local prototype only. Replace it with PostgreSQL transactions for deployment; do not run it on multiple API instances.
- `routes/plans.js` and interview routes: authenticate, validate, call services, return explicit status/error codes. Do not allow the browser to choose an arbitrary credit balance or plan price.
- `interview-coach-web`: render plan data from the API/shared catalog, display availability, and provide session controls. The UI is never the authority for entitlement or session duration.
- Future `payments/`: provider-specific checkout and verified webhook adapter. A verified webhook should grant entitlements through the application service; the browser redirect must never grant credits.

### Production data model to add before charging

Use PostgreSQL with migrations and these core records:

1. `users` — verified identity and account status.
2. `plan_versions` — immutable price/benefit snapshots; plan edits should not rewrite existing purchases.
3. `entitlement_grants` — account, plan version, amount, validity window, source, and status.
4. `credit_ledger` — append-only grant/reserve/consume/release/expire/refund events with an idempotency key. Derive available balance from this ledger or a transactionally maintained balance; never trust a client balance.
5. `interview_sessions` — owner, status, plan/grant reference, server start/end, max duration, completion/report state.
6. `provider_usage` — provider/model, session, measured token usage, estimated cost, and error outcome; no raw content.
7. Later, `orders`/`payment_events`/`subscriptions` — provider IDs, amount/currency, verified status, renewal/cancel state, and idempotent webhook IDs.

Reserve and consume within database transactions. Make each operation idempotent so retries, duplicate webhooks, or a browser refresh cannot double-spend or duplicate grants. Release a reservation on provider setup failure; consume on the agreed successful completion event; make refunds/revocations explicit compensating ledger entries. Define this policy before connecting checkout.

## Work to prepare now, without a payment gateway

1. Keep current planned cards and disabled controls; do not collect payment information.
2. Centralize plan IDs and feature limits so site and API cannot drift. Add shared API schemas for plan catalog, entitlement state, session start, and usage.
3. Add a development usage-metering interface and session cost report with synthetic/local data first; populate it from real provider usage only when the provider returns it.
4. Define operational policy: session duration, report retry rules, what qualifies as provider failure, credit restoration, monthly reset, expiry, cancellation, refunds, and support route.
5. Design PostgreSQL migrations and repository interfaces. Keep local JSON adapters clearly marked local-only until deployment is authorized.
6. Add server-enforced session expiry and spend controls before paid plans. Current browser-side timer is not an enforcement boundary.
7. Complete verified email, password recovery, account deletion/export, privacy/terms disclosures, retention rules, rate limiting, monitoring, database backups, and deployment secrets before production.
8. Validate one interview end-to-end with real users and measure report usefulness, session length, failure rate, cost, repeat use, and stated purchase intent before enabling paid offers.

## Launch gates for paid checkout

- [ ] PostgreSQL account, session, entitlement, and ledger repositories are deployed with migrations and backups.
- [ ] Entitlement reservation/consumption/release is atomic, idempotent, and tested under concurrent requests.
- [ ] A server-side maximum duration closes/invalidates the Realtime session; client timer is only presentation.
- [ ] Cost per completed and failed session is measured from actual usage; per-user and total spend limits alert/stop runaway use.
- [ ] Paid plan price, duration, renewal, non-rollover/rollover, refund, cancellation, tax display, and support terms are reviewed.
- [ ] Provider webhooks are signature-verified, idempotent, monitored, and are the only path from paid order to credits.
- [ ] Privacy, retention, deletion/export, incident response, and production secrets are reviewed.
- [ ] Session/report quality and user willingness to pay have been validated with a small cohort.

Until these gates pass, **paid plans remain planned, not purchasable**. The local implementation is useful for development but is not production billing infrastructure.
