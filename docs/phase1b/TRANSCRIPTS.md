# Phase 1B executed exchanges — 20 December 2026

These exchanges were captured from the actual authenticated Fastify preparation → session → controlled open/turn → approval/claim/delivered → report handlers. Accounts, notes, typed speech, planner, token and report responses are synthetic. They are not live AI or microphone transcripts. No external provider calls occurred. The connected React browser independently exercised A, C and testing-only D; see screenshots and browser checks.

## A/B inputs held constant

Role: frontend engineer. Level: senior. Notes:

> The Meridian checkout screen renders widgets described by the server.
> The Quasar search box fetches suggestions as the customer types.

JD: Support older app versions. Reliable search on slow connections.

Only selected project differs between A and B.

## A

Selected: **Server-driven checkout**

> The Meridian checkout screen renders widgets described by the server.

**Alex**: Which part of the checkout screen did you personally work on?

**You**: I owned the client-side fallback and wrote its tests.

**Alex**: An older app receives a required widget it cannot display. What should happen to checkout?

**You**: I wrote a test that reproduced this failure.

**Resulting feedback (report-provider double; not a live model quality claim)**

Retained answer: “I wrote a test that reproduced this failure.”

Demonstrated: There wasn’t enough evidence to identify a strength yet.

Still needed: Verification remains to be established.

Next: What result did your test establish?

Question attached to report input: “An older app receives a required widget it cannot display. What should happen to checkout?”

Unassessed: Coding, System design, Leadership.

## B

Selected: **Search suggestions**

> The Quasar search box fetches suggestions as the customer types.

**Alex**: Which part of the search experience did you personally work on?

**You**: I owned the client-side fallback and wrote its tests.

**Alex**: A slower response arrives after newer suggestions are visible. How do you keep the results correct?

**You**: I wrote a test that reproduced this failure.

**Resulting feedback (report-provider double; not a live model quality claim)**

Retained answer: “I wrote a test that reproduced this failure.”

Demonstrated: There wasn’t enough evidence to identify a strength yet.

Still needed: Verification remains to be established.

Next: What result did your test establish?

Question attached to report input: “A slower response arrives after newer suggestions are visible. How do you keep the results correct?”

Unassessed: Coding, System design, Leadership.

## C

Selected: **Server-driven checkout**

> The Meridian checkout screen renders widgets described by the server.

**Alex**: Which part of the checkout screen did you personally work on?

**You**: I skip optional widgets and block submission if a required step cannot load.

**Alex**: How would you test that an older app cannot bypass a required step?

**You**: I wrote a test that reproduced this failure.

**Resulting feedback (report-provider double; not a live model quality claim)**

Retained answer: “I wrote a test that reproduced this failure.”

Demonstrated: There wasn’t enough evidence to identify a strength yet.

Still needed: Verification remains to be established.

Next: What result did your test establish?

Question attached to report input: “How would you test that an older app cannot bypass a required step?”

Unassessed: Coding, System design, Leadership.

## D

Selected: **Server-driven checkout**

> The Meridian checkout screen renders widgets described by the server.

**Alex**: Which part of the checkout screen did you personally work on?

**You**: My team built it. I only wrote tests.

**Alex**: How would you test that an older app cannot bypass a required step?

**You**: I wrote a test that reproduced this failure.

**Resulting feedback (report-provider double; not a live model quality claim)**

Retained answer: “I wrote a test that reproduced this failure.”

Demonstrated: There wasn’t enough evidence to identify a strength yet.

Still needed: Verification remains to be established.

Next: What result did your test establish?

Question attached to report input: “How would you test that an older app cannot bypass a required step?”

Unassessed: Coding, System design, Leadership.

## D-negated

Selected: **Server-driven checkout**

> The Meridian checkout screen renders widgets described by the server.

**Alex**: Which part of the checkout screen did you personally work on?

**You**: I didn't build it. I tested the integration.

**Alex**: How would you test that an older app cannot bypass a required step?

**You**: I wrote a test that reproduced this failure.

**Resulting feedback (report-provider double; not a live model quality claim)**

Retained answer: “I wrote a test that reproduced this failure.”

Demonstrated: There wasn’t enough evidence to identify a strength yet.

Still needed: Verification remains to be established.

Next: What result did your test establish?

Question attached to report input: “How would you test that an older app cannot bypass a required step?”

Unassessed: Coding, System design, Leadership.

## D-harness

Selected: **Server-driven checkout**

> The Meridian checkout screen renders widgets described by the server.

**Alex**: Which part of the checkout screen did you personally work on?

**You**: I built the test harness, not the checkout feature.

**Alex**: How would you test that an older app cannot bypass a required step?

**You**: I wrote a test that reproduced this failure.

**Resulting feedback (report-provider double; not a live model quality claim)**

Retained answer: “I wrote a test that reproduced this failure.”

Demonstrated: There wasn’t enough evidence to identify a strength yet.

Still needed: Verification remains to be established.

Next: What result did your test establish?

Question attached to report input: “How would you test that an older app cannot bypass a required step?”

Unassessed: Coding, System design, Leadership.

## D-implementation

Selected: **Server-driven checkout**

> The Meridian checkout screen renders widgets described by the server.

**Alex**: Which part of the checkout screen did you personally work on?

**You**: I personally implemented the checkout renderer.

**Alex**: An older app receives a required widget it cannot display. What should happen to checkout?

**You**: I wrote a test that reproduced this failure.

**Resulting feedback (report-provider double; not a live model quality claim)**

Retained answer: “I wrote a test that reproduced this failure.”

Demonstrated: There wasn’t enough evidence to identify a strength yet.

Still needed: Verification remains to be established.

Next: What result did your test establish?

Question attached to report input: “An older app receives a required widget it cannot display. What should happen to checkout?”

Unassessed: Coding, System design, Leadership.

## All roles and levels

The following actual route exchanges use local matching, six project families and all three experience levels. Synthetic typed candidate contribution is held constant. Each opener and first probe was claimed and delivered. These paths do not each generate a report; the original 18 integrated paths cover report generation separately.

### frontend-engineer · early · Server-driven checkout

Source: Checkout renders widgets described by the server.

**Alex**: Which part of the checkout screen did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: What should a customer see if one checkout widget fails to load?


### frontend-engineer · mid · Server-driven checkout

Source: Checkout renders widgets described by the server.

**Alex**: Which part of the checkout screen did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: When would you hide a failed checkout widget instead of stopping checkout?


### frontend-engineer · senior · Server-driven checkout

Source: Checkout renders widgets described by the server.

**Alex**: Which part of the checkout screen did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: An older app receives a required widget it cannot display. What should happen to checkout?


### frontend-engineer · early · Search suggestions

Source: The search box fetches suggestions while customers type.

**Alex**: Which part of the search experience did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: What should the search box show while a suggestion request is still loading?


### frontend-engineer · mid · Search suggestions

Source: The search box fetches suggestions while customers type.

**Alex**: Which part of the search experience did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: What do users gain or lose if you keep old suggestions visible during a new request?


### frontend-engineer · senior · Search suggestions

Source: The search box fetches suggestions while customers type.

**Alex**: Which part of the search experience did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: A slower response arrives after newer suggestions are visible. How do you keep the results correct?


### backend-engineer · early · Order creation API

Source: The order API processes create-order requests and retries after a timeout.

**Alex**: Which part of order creation did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: What should a retry return when the order already exists?


### backend-engineer · mid · Order creation API

Source: The order API processes create-order requests and retries after a timeout.

**Alex**: Which part of order creation did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: What trade-off did you consider when deciding how long to remember a request?


### backend-engineer · senior · Order creation API

Source: The order API processes create-order requests and retries after a timeout.

**Alex**: Which part of order creation did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: Two servers receive the same request together. What prevents a second order?


### backend-engineer · early · Notification worker

Source: A notification worker processes queued deliveries and retries failures.

**Alex**: Which part of the notification worker did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: What should the worker do after a temporary delivery failure?


### backend-engineer · mid · Notification worker

Source: A notification worker processes queued deliveries and retries failures.

**Alex**: Which part of the notification worker did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: How would you choose between retrying immediately and waiting?


### backend-engineer · senior · Notification worker

Source: A notification worker processes queued deliveries and retries failures.

**Alex**: Which part of the notification worker did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: The provider accepts a notification just before the worker crashes. What happens on redelivery?


### fullstack-engineer · early · Order confirmation

Source: The browser checkout page requests an order and shows status after a refresh.

**Alex**: Which part of the checkout flow did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: What should the page show while the order API is still processing the request?


### fullstack-engineer · mid · Order confirmation

Source: The browser checkout page requests an order and shows status after a refresh.

**Alex**: Which part of the checkout flow did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: When would you check order status instead of retrying order creation?


### fullstack-engineer · senior · Order confirmation

Source: The browser checkout page requests an order and shows status after a refresh.

**Alex**: Which part of the checkout flow did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: The order is saved but the browser times out. How does a refreshed page find the right order?


### fullstack-engineer · early · Resumable uploads

Source: The browser uploads parts of a file and the server tracks received parts.

**Alex**: Which part of the upload flow did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: How does the page know which parts the server has received?


### fullstack-engineer · mid · Resumable uploads

Source: The browser uploads parts of a file and the server tracks received parts.

**Alex**: Which part of the upload flow did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: When should the page trust the server’s progress over its local progress?


### fullstack-engineer · senior · Resumable uploads

Source: The browser uploads parts of a file and the server tracks received parts.

**Alex**: Which part of the upload flow did you personally work on?

**You**: I personally implemented the feature and its recovery path.

**Alex**: The server saves a part but the browser misses confirmation. How does the next upload resume safely?

