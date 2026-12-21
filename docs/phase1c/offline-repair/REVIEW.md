# Phase 1C offline repair — partial implementation / stopped

20 December 2026. This packet is not a completed verification or release approval.

## Actual local flow

Read-only GET `http://127.0.0.1:8083/v1/realtime/status` returned configured=true and phase1A=false, phase1B=false, phase1C=false. See [local-status.json](local-status.json). Listener inspection found the API in interview-coach-api on 8083 and Vite in interview-coach-web on 8082. Vite config proxies /api to http://127.0.0.1:8083/v1. The controller defaults to /api unless VITE_API_URL overrides it; an effective browser override was not independently verified.

The currently running API is the general flow, not Phase 1C. The supplied review's recording observations (ratings and raw answer cards) match that distinction. The exact historical recording flags/build are unknown. No real account/session was started and no real running process or flags were changed.

## Implemented, with verification boundaries

- Separate titled bullets beneath a plural Projects heading into independently selected excerpts; preserve supporting bullets under a single heading.
- Track implementation/testing/other-team contribution scope; retain uncontradicted selected facts/JD for a first testing disclosure or innocent negative design statement.
- Resolve a clear ownership correction using its object/pronoun; suspend ambiguous references for clarification instead of evaluating them.
- Reject code/develop implementation assumptions about testing scope, unrelated clarification and unsupported definite entities; allow a neutral correct amount.
- Preserve the question for acknowledgements and wait/repeat controls; no model request for those controls.
- Group contiguous final answer segments by parent question for reports, preserve segment IDs and propagate grouped disputes. This addition has NOT received its required end-to-end verification.
- Added confirmed follow-up-context withdrawal through the existing controlled route and React dialog, cancelling pending generation and omitting future document hints. This addition has NOT been browser/transport verified; responsive layout remains unverified.

These are current working-tree changes, not independently proven complete fixes. The lexical validator is deliberately conservative but still rejects a valid sustained-conversation probe. Scope/correction logic needs wider regression coverage.

## Before and after evidence

[before.log](before.log): deliberately failing defect regression baseline, run once before logic edits.

[focused-after.log](focused-after.log): 13/13 focused repair cases passed at the first repaired revision. Subsequent scope/validator/UI changes were not followed by another focused run; do not interpret this as final-tree coverage.

[compatibility-first.log](compatibility-first.log): 9/13 passed, 4 failed.

[compatibility-after.log](compatibility-after.log): after diagnosis and changes, 10/13 passed, 3 failed. This was the second failing compatibility run: stopped under the approved two-failure rule. No further implementation or tests were run.

Latest compatibility run passed all six answer-swap pairs with real preparation/session/claim/delivery/report routes and scripted external boundaries; all 18 role/level/depth combinations (nine combinations, two depths); M1/M3/M5/M8/M9/M10 route scenarios; permission/JD cases; cancellation/timeout/caps; source overflow/section assertions except the shared-count test; feature guards and planner timeout.

Failures:
1. FE four-answer thread: final proposed question receives a fallback (`What behavior did you check when testing exposed error?`). The expected generated probe was not delivered. Investigate conservative noun-group validation against the captured current/prior evidence; no further attempt made.
2. Planner-count fixture asserts one planner call globally, but adding explicit preparation consent to prior scenarios makes the shared capture contain fourteen. Scope the assertion to that test's request interval, retaining the one-call invariant.
3. Report-input assertion expects the FE thread capture, which was not appended because failure 1 interrupted that test. This is dependent, not evidence that report correctness passed.

## Fixture changes

Historical continuation traces and packet were preserved. New replay explicitly enables preparation and follow-up consent for S1–S6, the three sustained threads and additional project-specific scenarios; independent opt-out tests remain.

Three scripted questions were adjusted in test fixtures, never runtime/provider input expectations: S1 removes an unsupported `order` noun; S5 explicitly frames a hypothetical API rejection rather than introducing a definite screen; FE asks what the mapping exposes without inventing an image display component. Existing assertions requiring generated delivery were retained and still fail for the sustained thread. These are scripted integration probes, not live model judgments.

## Not completed

Matched theatre/loan constant-answer route experiment with both/on, off and preparation-only cases; durable mixed-role clarification sequence; ambiguous-reference recovery; sharing-withdrawal transport race; grouped-answer report/dispute tests; full API/web regressions and 34 acceptance cases; original integrated regressions; disposable PostgreSQL recovery tests; build/whitespace checks; desktop/mobile screenshots and UI comparison; default-general versus controlled fresh-session A/B route capture. No screenshots were taken in this pass; old screenshots must not be represented as new.

The existing free-session route assertions passed 240 seconds in the targeted compatibility run. The review's historical 14:56 screenshot cannot identify its exact flags/build or entitlement; a 15-minute pack allowance explains a 15-minute timer in general but is not proof about that historical session. No allowance changes were made.

## Live replay inspection only

`scripts/phase1c-live-replay.js` resets calls to zero each invocation, enforces only a per-invocation request cap, hardcodes empty authorisedProjectFacts/JD, returns validation without actual controller claim/delivery, captures no provider token usage or cumulative spend, and does not conduct interactive follow-ups. Separate evaluation requires cumulative request/spend accounting, usage capture, real eligible consent context and controller delivery/interactive sequences. Runner unchanged; no live evaluation or budget changes.

## Limits and rollback

Zero external AI calls; provider outputs and coaching are scripted doubles. Timing in [offline-traces.json](offline-traces.json) measures local injection plus stubs, not provider/audio latency or feedback usefulness. Nothing deployed/pushed/committed; no payments, credits, models, dependencies, production flags or real account data changed.

See [LOCAL_RUN.md](LOCAL_RUN.md) for mode commands, [TRANSCRIPTS.md](TRANSCRIPTS.md) for actual successful captured exchanges, [FILES.md](FILES.md) for snapshots. Do not use broad git reset/checkout: repositories had extensive pre-existing staged and unstaged work. Operational rollback is leaving all three capabilities disabled. Source rollback requires reviewing this pass's edits against the existing tree; snapshots are cumulative and are not a safe reverse patch.
