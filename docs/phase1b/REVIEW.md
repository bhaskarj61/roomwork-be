# Phase 1B consolidated verification packet

20 December 2026. Development only. No deployment, push, merge, payment change, production flag change or Phase 1C work.

**Outcome:** scoped implementation and offline integration verification completed. Live provider/microphone quality and a rendered side-by-side reference comparison are not verified. This packet is not a production-release approval.

## Evidence index

- [Executed A/B/C/D exchanges, ownership variations and all role/level paths](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/docs/phase1b/TRANSCRIPTS.md)
- [Desktop/mobile screenshot gallery](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/docs/phase1b/SCREENSHOTS.md)
- [Raw A/B/C/D route capture](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/docs/phase1b/abcd-http.json)
- [New 18 prepared paths](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/docs/phase1b/prepared-18-paths.json)
- [Original 18 integrated paths](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/docs/phase1b/original-18-paths.json)
- [34 acceptance results](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/docs/phase1b/acceptance-results.json)
- [Phase 1B-off baseline](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/docs/phase1b/phase1b-off-baseline.json)
- [Connected browser observations](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/docs/phase1b/browser-checks.json)

## Causes found and fixes

1. **Evidence ENOENT:** the capture variable previously pointed at root docs while the directory existed under API docs. The test now creates `dirname(PHASE1B_CAPTURE)` recursively before writing. This pass uses one canonical API evidence directory.
2. **Ownership attribution:** team construction was confused with candidate implementation; building a test harness could also be mistaken for building the feature. The bounded first-probe selector now distinguishes first-person testing contributions from feature implementation, including explicit negation and optional contribution adverbs. No requested test sentence is hardcoded into application logic. All four requested variations retain the answer as evidence.
3. **Preparation consent:** AI sharing had been treated as required for preparation. It is now an optional provider gate. Declining uses the local matcher; it does not block selection, turn saving on, or call the planner. Save-progress remains independent. Existing interview-audio/provider consent is still required at the actual start boundary.
4. **Mic cancellation:** closing the setup dialog now stops acquired media tracks and clears mic/speaker readiness and audio consent, including Escape cancellation. Reopening requires a fresh readiness check; no reservation is created by the check.
5. **Stale UI:** versioned preparation results cannot overwrite edits; account changes clear prepared state and AI consent; returning from a completed controlled interview invalidates its started selection. Inputs still use the existing draft mechanism.
6. **Presentation:** scoped warm-paper parent, mobile spacing and scroll reset prevent the preparation view opening partway down the document. Fictional-project copy matches the approved wording. No extra navigation or demo conversations shipped.
7. **Minimal excerpts:** planner input filtering now also excludes unrelated biography/inventory sentences, in addition to contacts, obvious instruction lines and labelled identifiers. This is heuristic filtering, not a guarantee that arbitrary personal details can be detected.

## Executed checks

All commands used Node 24.22.1. Each log records its own elapsed time. Counts are test-runner counts; acceptance/matrix cases are included in API totals, not additional tests to add to 230.

| Check | Actual result | Evidence |
| --- | --- | --- |
| Targeted Phase 1B | 9 passed, 0 failed, 0 skipped | targeted-final.log |
| API regression | 230 passed, 0 failed, 0 skipped | api-regression.log |
| Original acceptance | 34/34 active cases passed | acceptance-results.json |
| Original integrated branches | 18/18, nine role/level pairs × weaker/stronger | original-18-paths.json |
| New prepared branches | 18/18, six topics × three levels, actual session/controlled routes | prepared-18-paths.json |
| Ownership | Four requested variants, plus A/B/C/D, actual route/delivery/report assertions | abcd-http.json |
| Phase 1B-off comparison | Baseline preserved: A and B still produce the same generic follow-up with 1B off | phase1b-off-baseline.json, baseline.log |
| PostgreSQL | 11 passed, 0 failed, 0 skipped; disposable local schemas, fresh-process recovery/races | postgres-regression.log, recovery-postgres-postgres.json |
| JSON recovery | Fresh temporary files/subprocess recovery matrix passed | api-regression.log, recovery-json-json.json |
| Frontend | 15 passed, 0 failed, 0 skipped | web-regression.log |
| Build | Passed, 51 modules | build.log |
| Whitespace | API and web staged + working diffs passed | commands below |
| Browser | Two exact viewports, six requested screens, timeout/edit/account/mic/draft observations | SCREENSHOTS.md, browser-checks.json |

The earlier stopped pass remains historical, not a current failure. In this fresh pass, an expanded ownership test command failed because “I only wrote…” was not parsed. Diagnosed the missing optional adverb, fixed it, then reran successfully. No assertions were weakened. Browser tooling had an acknowledgement timeout for the long wait/scroll and an ambiguous modal button; state was inspected and the modal scoped correctly. The eight-second timeout was verified by observing the UI after nine seconds, not by claiming that a timed-out browser wait passed.

## Personalisation and ownership result

A and B use the same role, seniority, notes, JD and candidate answer: “I owned the client-side fallback and wrote its tests.”

- A selects checkout → “An older app receives a required widget it cannot display. What should happen to checkout?”
- B selects search → “A slower response arrives after newer suggestions are visible. How do you keep the results correct?”
- C already distinguishes optional and required widget failures → “How would you test that an older app cannot bypass a required step?”
- “My team built it. I only wrote tests.” → testing probe.
- “I didn't build it. I tested the integration.” → testing probe.
- “I built the test harness, not the checkout feature.” → testing probe.
- “I personally implemented the checkout renderer.” → implementation/consequence probe.

The actual delivered approval text equals the report’s paired question. Evidence retains the candidate’s exact answer. The browser’s testing-only report quotes the testing contribution and makes no architecture-ownership claim. Its neutral feedback comes from a test double; this proves routing/projection consistency, not that a live model will always judge correctly. Report scoring was not modified.

## Lifecycle, access and consent

- Optional AI preparation unchecked: local checkout/search choices remain available. No planner request; save-progress can independently be false or true. Four API consent/save combinations passed.
- Explicit continue starts at most one identical in-flight proposal. Project selection and typing do not call the planner. Manual edits use local matching.
- Slow proposal: client exits pending view after eight seconds. Manual editor is available immediately. A nine-second simulated result did not replace the edited laboratory-project selection.
- Invalid/malformed/unmatched proposals fall back safely; unknown projects remain neutral. JD alone cannot invent a resume project.
- Source revision, role, level, owner and choice binding reject forged, expired and changed selections. Fifteen-minute ephemeral plan expiry tested; immutable project snapshot attached only at existing session start.
- Normal sign-out clears preparation and AI consent. A different synthetic account loads its own allowance. No cross-account plan is accepted.
- Mic close/reopen resets readiness and stops tracks. Preparation and mic checking leave allowance unreserved and clock unstarted. Existing start boundary rechecks allowance; exhausted state blocks start.
- Reload preserves existing role/experience/resume/JD draft. The new prepared plan and AI-preparation consent are not persisted in browser storage.

## Duration and controlled voice

Free interview sessions in the actual route matrix return **240 seconds**. Connected React starts at four minutes; setup says the timer has not started. The previously supplied **14:56** image was a 15-minute pack-entitled synthetic session with four seconds elapsed, not the free route. This pass does not change either entitlement.

Server approval → claim → delivered retains the reviewed question string. Existing frontend controlled-transport tests cover speech/caption consistency and interruptions with synthetic speech/media. Browser speech and microphone are doubles; natural voice quality, real device capture, noise filtering and provider latency are not claimed verified.

## Design verification

Connected React captures were taken at **1366×768** and **390×844** for project selection, personalised preview, manual entry, fictional fallback, interview and feedback. Inspected the supplied HTML’s readable layout/type/color rules and compared those with the application. Desktop uses two columns; mobile stacks selection above preview, with 18 px margins, usable radio targets and vertical scrolling. Measured document width equals viewport width on tested preparation layouts.

**Limitation:** the browser security policy blocked rendering the supplied local `file://` reference. No alternate transport was used to bypass that block. Therefore rendered pixel-by-pixel/reference interaction parity is unverified. Screenshots are of the actual connected application, not the HTML demo. The existing app header/footer are preserved as instructed.

## Provider usage and latency

- A/B/C/D + three extra ownership HTTP captures: 7 simulated planner proposals, 7 simulated tokens, 7 simulated reports; **0 actual external calls**.
- New 18 prepared HTTP paths: local matcher, 18 simulated tokens, no live provider calls.
- Fresh browser fixture after restart: 1 simulated planner and 2 combined simulated voice-token/report requests; **0 actual external calls**. Earlier browser-run counts are retained separately, not silently added to a live-usage total.
- Phase 1B-off baseline: 12 simulated tokens + 8 simulated report requests; 0 real provider calls.
- Planner timeout ceiling: eight seconds, observed in React with a nine-second injected delay. No artificial delay in normal local matching. Real model throughput, cost and end-to-end voice latency remain unmeasured because paid calls were prohibited.

## Changed files in the Phase 1B scope

Both repositories contained substantial completed staged/unstaged work before this pass. It remains intact. This list identifies Phase 1B files touched, not an assertion that every current git modification belongs to this pass.

API:
- [/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/src/config.js](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/src/config.js): subordinate development capability.
- [/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/src/routes/interviews.js](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/src/routes/interviews.js): authenticated preparation lifecycle, session snapshot.
- [/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/src/application/project-preparation.js](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/src/application/project-preparation.js): bounded provider adapter, sanitization, local fallback, consent, revision binding.
- [/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/src/application/project-preparation-probe.js](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/src/application/project-preparation-probe.js): selected topic/level and contribution-specific first probes.
- [/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/src/application/controlled-screen.js](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/src/application/controlled-screen.js): prepared opener/probe integration into preserved controller.
- [/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/src/domain/project-preparation-content.js](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/src/domain/project-preparation-content.js): reviewed six-topic wording.
- [/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/test/phase1b.test.js](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/test/phase1b.test.js): executable regressions, captures and directory creation.
- [/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/test/phase1b-browser-server.mjs](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-api/test/phase1b-browser-server.mjs): isolated synthetic browser fixture only; no .env load or real provider traffic.

Web:
- [/Users/bhaskarjoshi/Documents/roomwork/interview-coach-web/src/components/Preparation.jsx](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-web/src/components/Preparation.jsx): integrate preparation sharing/selection before existing mic setup.
- [/Users/bhaskarjoshi/Documents/roomwork/interview-coach-web/src/components/ProjectPreparation.jsx](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-web/src/components/ProjectPreparation.jsx): connected reference-based selection/manual/fictional UI and cancellation handling.
- [/Users/bhaskarjoshi/Documents/roomwork/interview-coach-web/src/project-preparation.css](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-web/src/project-preparation.css): scoped reference styling/responsiveness.
- [/Users/bhaskarjoshi/Documents/roomwork/interview-coach-web/src/interview/controller.js](/Users/bhaskarjoshi/Documents/roomwork/interview-coach-web/src/interview/controller.js): explicit preparation bridge, invalidation, independent consent and mic cleanup.

Evidence/documentation: this directory and root PROGRESS.md. No database migrations, account plan modifications, model changes or payment changes in this pass.

## Reproduction commands

From API, using the existing Node 24 runtime:

```sh
mkdir -p docs/phase1b
PHASE1B_CAPTURE="$PWD/docs/phase1b/abcd-http.json" node --test test/phase1b.test.js
ROOMWORK_PHASE1_ACCEPTANCE=/Users/bhaskarjoshi/Downloads/Roomwork_Phase1/Acceptance.json ROOMWORK_PHASE1_EXAMPLES=/Users/bhaskarjoshi/Downloads/Roomwork_Phase1/Examples.json ROOMWORK_PHASE1_RESULTS="$PWD/docs/phase1b/acceptance-results.json" ROOMWORK_PHASE1_HTTP_CAPTURE="$PWD/docs/phase1b/original-18-paths.json" RECOVERY_CAPTURE="$PWD/docs/phase1b/recovery-json" node --test test/*.test.js
ROOMWORK_FOCUSED_CAPTURE="$PWD/docs/phase1b/phase1b-off-baseline.json" node --test test/phase1a-focused-verification.test.js
RECOVERY_CAPTURE="$PWD/docs/phase1b/recovery-postgres" node --env-file-if-exists=.env --test test/postgres-*.integration.js
git diff --check
git diff --cached --check
```

From web: `node --test test/*.test.js`, `npm run build`, and both whitespace commands. PostgreSQL tests require the existing local database configuration and create disposable schemas; they must not target production.

## Remaining limitations and launch decisions

- No live model, real OAuth, real microphone/audio, device/network interruption or payment test was executed. Synthetic provider feedback does not establish real technical assessment quality.
- Recognized preparation topics are deliberately limited to the six approved families. Other projects use neutral/manual questioning. Free-form adaptive expansion belongs to Phase 1C and is not implemented.
- Heuristic ownership and excerpt matching cannot cover every natural-language formulation; ambiguous contributions remain conservative rather than establishing authorship from resume text.
- Full accessibility audit, screen readers and every viewport are not covered by two responsive sizes.
- Rendered HTML reference parity is blocked as described above.
- Existing production startup restriction and production-disabled controlled Phase 1A remain unchanged. Deployed revision is not established by this local run.
- Earlier storage/paid-launch decisions remain: JSON is single-writer development storage; save-off response-loss and multiwriter constraints are not fixed here. Future paid launch requires the separately approved saved-PostgreSQL consent implementation. No purchase flow is enabled.

## Rollback

Unset `ROOMWORK_PHASE1B` or set it to `false`, then restart the development API. Capability is off by default and cannot be enabled in production; Phase 1A and Phase 1A.1 remain controlled by their existing settings. Do not reset git or discard unrelated work. The synthetic verification server was stopped after capture; regular user development services and account balances were not changed.
