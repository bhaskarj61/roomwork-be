# Phase 1C review — PARTIAL / STOPPED

20 December 2026. This is a partial implementation packet, not a completion or release approval. Stopped after the second targeted-suite failure, as required. No paid AI, deployment, push, merge, payments or Phase 1D.

## Exact blocker

The second targeted run fails in `three four-answer threads: corrections, unknown domain and dual prior sources reach reports`, at the harness assertion that preparation has a selectable project. The first two traces (FE and BE) completed. The full-stack source **“Inspection app synchronises underground survey forms.”** has no recognized action in `detectSections` in `src/application/open-project-preparation.js`, so it returns zero choices. This exposes an overly restrictive local action eligibility gate for unfamiliar project language. Adding just the test phrase would be insufficient; section retention must be generalized without promoting skills lists or inventing project boundaries. No third attempt or further implementation was performed.

## Work implemented but not fully verified

- Server-owned default-off Phase 1C, subordinate to effective non-production 1A and 1B. Existing production guards retained.
- New source-section preparation adapter, optional topic keys, local/manual fallback, all detected sections retained beyond two suggestions, overflow radio UI.
- Real structured Responses adapter reusing the report model configuration; actual final answer, question, prior eligible evidence, constraints and corrections sent as separate data. No runtime test fixture import.
- Adaptive controlled screen across substantive turns, bounded 3.5-second proposal wait, cancellation, duplicate in-flight reuse, validation, conservative correction exclusion, immutable approval and fallback.
- Controlled transport stops Phase 1C browser option selection and can cancel an awaiting adaptive turn on new speech.
- Phase 1C transcription token has no resume/JD; adaptive requests learn from candidate explanations only; report JD forwarding disabled for Phase 1C. Preparation permission does not silently become interview permission.
- Draft restoration changed to bind to authenticated owner and clear on sign-out/account change. These frontend changes have not yet been regression- or browser-verified.

## Executed verification and failures

| Operation | Result | Evidence |
| --- | --- | --- |
| API route syntax check | Passed | Invoked node --check src/routes/interviews.js |
| Adaptive screen syntax check | Passed | Invoked node --check src/application/adaptive-screen.js |
| First targeted suite | 3 passed, 3 failed | [First log](targeted-first.log) |
| Diagnosed and corrected | Missing “reads” action; testing-only attribution guard; over-broad overlap rejection | No test assertions weakened |
| Read-only/direct diagnostic after corrections | All six source fixtures detected; printed all three four-answer direct-controller traces | Diagnostic only, not route acceptance |
| Second targeted suite | **5 passed, 1 failed**, 0 skipped | [Second log](targeted-final.log) |
| Original 34 acceptance / original 18 paths / prepared 18 paths | **Not rerun for Phase 1C** | Earlier Phase 1B results are not current evidence |
| Full API / PostgreSQL recovery / frontend / build | **Not run after Phase 1C changes** | Stopped before these operations |
| Desktop/mobile and keyboard verification | **Not run** | No Phase 1C screenshots supplied |

Both targeted logs are retained. Diagnostic output did not certify the third trace through real preparation; the second run caught that missing source case. The direct diagnostic constructed the controller without the failing preparation path.

## Actual answer-swap follow-ups

These are **scripted provider responses delivered through the real Responses adapter and application validation/claim/delivered routes**. The same project, role, level and preceding question were held constant within each pair. They demonstrate integration and selected acceptance paths, not model intelligence. Expected wording lives in a test fixture, never in model inputs or runtime code. A live swap gate is unexecuted.

| Pair | Answer A → actual delivered question | Answer B → actual delivered question | Observable distinction |
| --- | --- | --- | --- |
| S1 | I reorder rows on every price update. → **Suppose price updates move a row. How would you preserve the selected instrument?** | I freeze sorting while a row has keyboard focus. → **What tells keyboard users that the frozen sorting order no longer reflects current prices?** | Moving instrument selection versus signalling a deliberately stale order. |
| S2 | I implemented selection when a seat changes availability. → **Suppose a selected seat becomes unavailable. What should the customer see?** | I only tested keyboard navigation. Another team implemented selection. → **How did you reproduce keyboard navigation and check the expected focus?** | Selection behavior versus reproducible keyboard focus testing. |
| S3 | Each page reads current employee records. → **Suppose employee records change during export. What would a later page contain?** | Every page reads the same database snapshot. → **What cost does keeping the database snapshot open impose on other writers?** | Changes during export versus snapshot lifetime/cost. |
| S4 | We reject a whole file on the first invalid row. → **What cost does rejecting the whole file impose when one invalid row is corrected?** | We accept valid rows and send the rest to a review queue. → **How would you reconcile reviewed rows with the valid rows already accepted?** | Full retry cost versus accepted/reviewed reconciliation. |
| S5 | The last device to reconnect overwrites the form. → **Suppose a device overwrites another form. How would the inspector discover lost edits?** | The API rejects stale revisions and returns both copies. → **How would the screen preserve both copies when the API rejects a stale revision?** | Lost edits versus conflict UI retaining both copies. |
| S6 | I showed the changed class before the server replied. → **Suppose the server rejects the changed class. What does the student see?** | I waited for confirmation before changing the timetable. → **What does the student see while the timetable waits for confirmation?** | Rejection after optimistic display versus pending confirmation. |

## Captured four-answer transcripts

Two complete route traces are available. The required third full-stack route trace is blocked at project selection and is not represented as completed.

### FE

**Alex** — What part of your chosen project did you work on?

**You** — I implemented image caching on slow devices.

**Alex** — What did image caching change for someone using a slow device?

**You** — I should clarify. Another team designed the cache. I only built the error mapping.

**Alex** — Which error information did your mapping expose to the image display?

**You** — The mapping exposes memory pressure separately from a missing image.

**Alex** — Suppose memory pressure occurs on the slow device. What should the image display receive?

**You** — I reproduced memory pressure with a constrained emulator and checked the exposed error.

**Alex** — What observable result proved the memory pressure mapping worked on that device?

**Feedback from the synthetic report provider:**

Quoted answer: I reproduced memory pressure with a constrained emulator and checked the exposed error.

Still needed: A further check remains unassessed.

The complete paired report input is included in offline-traces.json. This is wiring/projection evidence, not live technical feedback quality.

### BE

**Alex** — What part of your chosen project did you work on?

**You** — Our warehouse uses a Luma pass before dispatch.

**Alex** — What does the Luma pass mean in this warehouse?

**You** — Luma is a manual scan. I built a test harness, not the dispatch feature.

**Alex** — How did your test harness reproduce the manual scan?

**You** — I also owned error mapping for duplicate manual scans.

**Alex** — What did your error mapping return for a duplicate manual scan?

**You** — It returned the original dispatch reference; I tested two scans of the same package.

**Alex** — What result established that two manual scans kept the original dispatch reference?

**Feedback from the synthetic report provider:**

Quoted answer: It returned the original dispatch reference; I tested two scans of the same package.

Still needed: A further check remains unassessed.

The complete paired report input is included in offline-traces.json. This is wiring/projection evidence, not live technical feedback quality.

## Rejected proposal trace

The validator-only checks reject unrelated content, fabricated source IDs, testing-to-implementation attribution, unsupported metrics, multiple demands, advice, sensitive requests and invalid supersession. See raw `rejections` in [offline traces](offline-traces.json). These checks do not yet constitute the requested complete rejected-proposal-to-browser/audio/history acceptance proof.

Example rejected draft: **“Why did you implement the seat map architecture?”**, after a testing-only answer. Rejection reason: ownership. No approval is issued by the pure validator.

## Calls, evidence and latency

Counts below refer only to the final targeted run’s captured network boundary. Other direct-controller tests use injected providers without network. No real provider traffic was initiated.

- 1 simulated preparation request.
- 38 simulated adaptive requests: 12 answer-swap branches, 8 multi-turn answers, 18 role/level/depth paths.
- 34 simulated transcription-token requests.
- 14 simulated report requests.
- **Actual external requests: 0.**
- Captured final-answer-to-approval times are local Fastify-inject + scripted provider measurements only, in `latency`. They are not production or real-model latency.
- Approval-to-real-audio-start: **unmeasured**. No microphone or speech device was used.
- Timeout and cancellation direct-controller checks passed; late responses did not replace fallback/current approval. Generic fallback and generated outcomes are distinguished in application traces.

## Flags and rollback

Effective Phase 1C requires all of: NODE_ENV other than production, ROOMWORK_PHASE1A=true, ROOMWORK_PHASE1B=true and ROOMWORK_PHASE1C=true. Phase 1C defaults off. No .env or production configuration was changed. Turn off only ROOMWORK_PHASE1C and restart the development API to restore the previous interview path. Do not reset repositories or discard earlier work. Frontend owner-binding changes are shared; their regression verification remains pending.

## Modified/new implementation files

API:
- src/config.js
- src/routes/interviews.js
- src/application/adaptive-proposal.js (new real adapter and runtime instruction)
- src/application/adaptive-screen.js (new controller integration)
- src/application/open-project-preparation.js (new source-backed preparation)
- src/domain/adaptive-validation.js (new contract/safety validator)
- test/phase1c-fixtures.js (synthetic examples only)
- test/phase1c.test.js (route, validation, lifecycle and evidence harness)

Web:
- src/components/ProjectPreparation.jsx
- src/interview/controller.js
- src/interview/controlled-transport.js

Documentation: root PROGRESS.md and this evidence directory. Existing modified/staged Phase 1A/1B/recovery work remains preserved.

## Exact commands

Node: /Users/bhaskarjoshi/.nvm/versions/node/v24.22.1/bin/node. Working directory: interview-coach-api.

```sh
node --check src/routes/interviews.js
node --check src/application/adaptive-screen.js
PHASE1C_CAPTURE=$PWD/docs/phase1c node --test test/phase1c.test.js > docs/phase1c/targeted-first.log 2>&1
# After diagnosis and fixes, one authorized retry:
PHASE1C_CAPTURE=$PWD/docs/phase1c node --test test/phase1c.test.js > docs/phase1c/targeted-final.log 2>&1
```

Logs, not the surrounding shell’s final tail command, determine the failed test status.

## Pending implementation and verification

- Generalize local project-section retention; complete third route trace and all M1–M10 semantic cases.
- Tighten semantic repetition/resolved-point and attribution validation. The current validator is heuristic; JSON/source/lexical checks cannot prove technical correctness. Do not call it a complete semantic safety boundary.
- Verify candidate correction handling does not over-exclude unrelated useful context or retain retracted premises. Current retraction logic is conservative token-overlap matching and needs stronger evidence.
- Complete permitted selected-project/JD tie-breaking throughout adaptive turns. Current privacy-safe approach sends no document facts or JD at all during adaptive interviewing. It does not yet satisfy the full optional JD-target behavior.
- Verify all controls, reconnect, interruption races, consent payloads, owner A→B isolation, stale preparation and independent save choices across actual browser transport.
- Run all 34 original acceptance cases, original and prepared 18-path regressions, full frontend/API/build and isolated PostgreSQL recovery suite.
- Capture 1366×768 and 390×844 screenshots for long resume, project switching, manual fallback and multi-turn room.
- Add executable disabled live evaluation replay with operator call cap. No live evaluation executed.

## Later live review procedure — not authorized or executed

After offline completion, an explicitly authorized operator should use synthetic projects only, the same Responses adapter and validator, and a hard operator-provided request cap. Expected answers/fixture replies must remain hidden from the provider. Keep that runner outside account/credit/payment routes; record generated versus fallback, per-input requests and real latency. API charges would apply and require separate approval. This packet contains procedure guidance only; the executable replay runner is still pending. Require at least five of six generated answer-swap pairs to pass human swap review, sustained threads for all three roles, and zero critical privacy, ownership, stale-delivery or unsupported grading failures.

## Separate conclusions

- **Implementation:** partial, stopped under retry rule.
- **Offline integration:** 5/6 new top-level tests pass; full regression is unexecuted.
- **Live interview quality:** unverified; all provider replies are scripted.
- **Release readiness:** not approved. Default-off safeguards remain; no deployment.
