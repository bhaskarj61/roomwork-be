# Roomwork Phase 1C — continuation review

20 December 2026. **Implementation and authorised offline integration completed. Live-model quality and production release are not verified or approved.** No deployment, merge, push, live payments, paid AI calls or Phase 1D. Real external provider calls: **0**.

Start with [actual exchanges](TRANSCRIPTS.md), [screenshots](SCREENSHOTS.md), [changed files and source snapshots](FILES.md), and [raw route evidence](offline-traces.json). Original stopped evidence is preserved under [prior-attempt](prior-attempt/REVIEW.md); it is historical, not the current result.

## What changed and why

- Project eligibility now follows structural source sections and exact original spans/revisions, independently of familiar verbs, topics or technologies. Headings plus related bullets stay together. Unknown topics use null keys; all four projects remain reachable. Skill inventories and unsafe instructions do not become candidate projects. The unchanged underground-survey source now passes preparation → selection → full-stack thread → report.
- One real server-side Responses adapter proposes a bounded structured move per substantive final answer. It reuses the existing report model configuration; no model, provider, speech path or dependency was changed. There is no runtime import of example conversations.
- Trusted validation checks source IDs, question form, unsupported attribution/metrics/advice, exclusions and repeated demands. A small domain-independent relation check detects explicit already-resolved returns/exposed results. The old weak FE/BE proposals remain negative fixtures. The seat-focus and payroll comparison fixtures now ask one neutral demand.
- Corrections withdraw superseded ownership while retaining independent context such as slow devices and a newly claimed error-mapping contribution. Corrected ownership is excluded from report evidence. M10 supplies two earlier answer IDs to the later probe.
- Optional initially unchecked follow-up sharing sits above mic check, separately from preparation and save-progress consent. Its server snapshot is owner/revision/selection-bound. It resets on changing selection, source, owner, sign-out and expiry. Permitted requests contain selected excerpts and relevant JD hints only. Declined preparation keeps documents out of every provider payload. Token/report requests contain no CV/JD hints. Documents cannot establish candidate ownership.
- Controlled transport shows/speaks only claimed approved strings and retains a completed candidate answer while generation is cancelled. New speech aborts stale generation; repeats/reconnect do not generate extra model requests.
- Browser slow-planner verification found a race between the server fallback and the eight-second UI timeout. Phase 1C now caps the planner at 7.5 seconds, leaving delivery margin within the existing eight-second window. The connected 8.5-second simulated delay returned a usable local choice. UI also clears the review/consent on preparation expiry; server expiry was already enforced.
- Disabled-by-default, hard-capped later live replay uses the same adapter/validator. Refusal/cap enforcement were tested with simulated providers only.

## Results without double counting

| Suite | Executed result | Evidence |
| --- | --- | --- |
| API final | 243 passed, 0 failed, 0 skipped | [log](api-final.log) |
| Original acceptance | all 34 active cases; included in API count | [capture](acceptance.json) |
| Original integrated paths | 18; included in API suite | [capture](original-18.json) |
| Prepared paths | 18; included in API suite | [capture](prepared-18-paths.json) |
| Phase 1B, Phase 1C off | A/B/C/D and ownership variants; included in API suite | [capture](phase1b-off.json) |
| Phase 1C targeted | 13 tests, including 18 role/level/depth combinations, S1–S6, M1–M10 and source/permission checks; included in API count | [log](targeted-completion.log), [capture](offline-traces.json) |
| Web final | 28 passed, 0 failed, 0 skipped, including actual API + simulated-media transport cases | [log](web-final.log), [transport](transport.json) |
| PostgreSQL | 11 passed, 0 failed, 0 skipped; disposable local schemas and fresh subprocess recovery | [log](postgres.log), [capture](recovery-postgres-postgres.json) |
| Frontend build | passed, 51 modules | [log](build-final.log) |
| Staged and unstaged whitespace checks | passed in both repositories | [commands](COMMANDS.md) |
| Type check | no configured TypeScript/typecheck script in these JavaScript repositories; not claimed | [commands](COMMANDS.md) |

The final API and web runs include the latest expiry/deadline/transport changes. PostgreSQL checks were executed before the final UI-only and bounded planner deadline changes; no PostgreSQL/storage implementation was changed by this continuation.

## Actual evidence coverage

[Route captures](offline-traces.json) contain all six answer swaps and three four-answer FE/BE/FS traces including delivered questions, projected feedback and exact paired report input. Additional M1/M3/M5/M8/M9/M10 traces cover corrected versions, strong evidence, ambiguous terms, coursework, offline maps, consumer rebalancing, shared editor, rainfall and return to earlier context. M2/M4 are in the BE thread; M6 is the four permission/JD comparisons; M7 is the four-section selection and browser overflow check. Skills-only/instruction/contact cases yield no invented project; manual/fictional paths remain available.

[Transport evidence](transport.json) exercises unrelated/private/advice/ownership/metric/multiple-demand/fake-source/invalid-supersession proposals, actual fallback delivery, cancellation, timeout-late-output, owner teardown, repeat, reconnect and partial/control/switch paths. Rejected text is absent from active caption, speech sink, visible history and report input; one approved delivery per decision. Discarded-premise and resolved-demand comparisons also have direct validator assertions. Existing 1A acceptance/intent suites retain disputes, timing, offers and missing-voice cases.

[Browser checks](browser-checks.json) and screenshots show desktop/mobile long notes, fourth project selection, manual and fictional fallback, ownership correction through a multi-turn room, feedback, mic cancellation and the four-minute free timer. A→sign-out→B→reload cleared notes, JD and sharing choices with 1C on **and off**. Same-owner B draft reload was retained. No credit/timer starts during preparation/mic review. Review-expiry timer was implemented and server expiry checked; a full real-time fifteen-minute browser expiry wait was not performed.

## What these results do not establish

The model replies in offline captures are **scripted network-boundary fixtures**. Different delivered follow-ups prove the data path, validation and pairing, not that the real model independently chose them. No live swap-quality pass rate is claimed. Browser report text is a deliberately minimal scripted report response, not a demonstration of coaching quality; its generic feedback must not be taken as a product-quality result. The production adapter is real and never uses this fixture.

Semantic guards are conservative heuristics. They cannot prove arbitrary technical accuracy, resolve every paraphrase or distinguish every ownership clause. A separate authorised live evaluation and human review are still required. Real microphone/noise, OS voice naturalness, internet latency, full accessibility and device coverage remain unverified. Existing legacy setup/audio privacy descriptions still speak broadly about sharing resume/JD text; payload permissions are tested, but that shared legacy copy merits a separately approved wording review before release. No extra copy redesign was made in this phase.

Existing Phase 1A.1 limitations remain: independent concurrent JSON writers are not production-safe, save-off response loss needs launch review, and the deployed remote revision is unknown. No production startup guard was bypassed.

## Costs, calls and timing

External AI calls: **0**. [Captured provider-boundary payloads](offline-traces.json) record simulated requests and decisions. One adaptive request is made per eligible substantive turn, no second judge, no retry loop, no request for a control/duplicate/recovery. One optional bounded preparation request; selection/manual edits do not reparse with AI. Fallbacks are recorded separately from approved simulated generated proposals. Reports continue through the existing separate report call.

For twelve synthetic local answer-swap runs, final-answer→approval was 0.72–9.02 ms (median 2.58 ms). This is local Fastify injection plus scripted Responses, **not real model/network/audio latency**. [Transport captures](transport.json) record approval→simulated-speech-sink time where measured. No real audio-start or live latency claim. Simulated deliberate timeout delay is not counted as model latency.

## Failures and recovery in this fresh pass

[First targeted run](targeted.log) failed before tests due a duplicate local identifier introduced in the new correction-memory helper. It was diagnosed and renamed; [rerun](targeted-after-fix.log) passed 6/6. Expanded suites then passed, followed by the final runs above. The browser timeout race was separately reproduced, fixed within 1C and verified with the same slow-planner condition. Earlier failed attempts remain unmodified. No unchanged failing operation was retried twice.

Browser automation also encountered a stale prior tab and an invalid viewport-reset argument; it used the documented fresh tab and reset API. These are tooling events, not passing product tests.

## Runtime flags, rollback and release boundary

`ROOMWORK_PHASE1C` defaults off and is effective only outside production with both 1A and 1B enabled. Explicit flag/prerequisite/production tests passed. Real account entitlements, payment state, configuration secrets and production flags were not changed. Isolated browser stores were synthetic and the fixture server was stopped.

Rollback: set only `ROOMWORK_PHASE1C=false` (or remove it) in the **development** API environment and restart that API. Keep 1A/1B and recovery settings unchanged. Do not discard the dirty working tree or apply source snapshots over unrelated staged work. No schema migration is required for 1C. The flag-off regression and shared draft isolation were executed.

Implementation: completed for the approved offline scope. Offline integration: passed with the limits above. Live interview quality: unverified. Release readiness: **not approved**. Next decision is whether to authorise the capped live quality evaluation, not deployment or Phase 1D.
