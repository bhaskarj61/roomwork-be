# Roomwork Phase 1C offline repair — consolidated review

20 December 2026. **Completed and verified offline. Stop after Phase 1C. No deployment or production readiness claim.**

## What changed and why

1. **Citations, not weaker validation.** The final FE proposal now cites a1/a3/a4 for device context, memory-pressure distinction and actual check. Its original question is unchanged. Per-turn citations are explicit for FE/BE/FS. Missing-middle and missing-latest proposals still fail through actual routes with unsupported-entity/source reasons and only a neutral approved fallback is delivered. Withdrawn cache ownership remains excluded from reports.
2. **Independent evidence.** FE/BE/FS each create a fresh session and preserve their own trace, including on failure. All three finish four-answer test threads independently and together; exact delivered questions, provider inputs and eligible report pairings are captured. Planner counts are measured within each permission branch, not against a global array polluted by prior tests.
3. **Consent withdrawal is immediate and fail-closed.** Client delivery epochs invalidate held claims before captions, speech, history and delivered posts. Server revisions invalidate undelivered approvals. Both response orders are covered. Failed withdrawal blocks further context use until confirmed/reconciled on retry or reconnect; completed candidate answers remain. A neutral clarification replaces the unavailable context. Future serialized provider input strips project/JD markers from questions, constraints, tasks and exclusions, while original pairings remain local under existing retention settings. A later explicit candidate restatement is allowed. Save-progress consent is independent.
4. **Unsupported noun phrases checked independently.** Greedy extraction previously swallowed the second definite phrase, admitting an unsupported scanner only in one order. Both orders now fail, another domain is covered, genuinely supported scanner evidence and clearly hypothetical established-topic probes remain allowed. Neutral phrases use the same normalization as validation, preserving the valid correct/expected-amount question. No new runtime project keyword bank or test-sentence branch.
5. **Corrections and report isolation.** Ambiguous ownership stays pending until clarified. Contiguous final segments remain ordered under the same question; different questions remain separate. Report confirm/omit/dispute, interruption, early end and saved recovery are checked. The React report/dispute lifecycle now guards every result by owner/session/revision; new session, account change, return and page exit invalidate old callbacks. Actual connected UI checks hold an old report, switch owner/session, then release it: old feedback never renders. A failing second report shows only its own retry state.
6. **Mobile control layout.** Sharing withdrawal gets a full-width row on narrow screens; status/long controls wrap without overlapping.

## Actual local flow and timer

Read-only inspection of normal Vite's served module establishes `/api` → 8083 `/v1`. Its status has A/B/C all false. The existing general flow is therefore selected. The synthetic comparison establishes all-off general versus all-on controlled routes, session flags, claim/delivery and score-free project report. See `normal-local-observation.json`, the browser status/route captures and `repair-routes.json`. The recording's exact historical build is unknown.

Fresh free sessions assert a 240-second maximum. Connected UI starts at 04:00. A previous screenshot showing 14:56 is consistent with a 15-minute entitlement, but this task cannot establish that historical account/session's entitlement or cause; it was not accessed or changed. Existing pack, free allowance, timing and settlement rules are preserved.

## Verification and evidence

[Executed checks and commands](TESTS.md): full API **273/273**, frontend **34/34**, isolated PostgreSQL **11/11**, build and whitespace passed. Focused **43/43** and independent role runs overlap with the full API count. All 34 supplied acceptance cases, original/prepared role paths and 18 adaptive role/experience/depth combinations are included. No skipped cases in final full suites.

[Separate transcripts and actual feedback](TRANSCRIPTS.md), [screenshots](SCREENSHOTS.md), [API usage and local latency](API_USAGE.md), [changed files](FILES.md), [local startup and rollback](LOCAL_RUN.md). Raw route payloads retain authorized source IDs, proposals, rejection reasons, delivered text and report inputs. `transport.json` preserves held-claim event orders, cancellation, failure/reconnect and speech-boundary activity. Browser full accessibility trees accompany the two account-switch checks.

Earlier failed runs and original partial source snapshots remain preserved. Fresh failures and their diagnosis are indexed in TESTS.md. The continuation did not retry unchanged failing operations or reach a new two-failure stop.

## Limits and decisions still needed

- Every AI response was simulated; no actual model quality, technical correctness, unfamiliar-project reasoning, real voice naturalness, microphone noise behavior or external network latency is proven. The returned fixture feedback deliberately says unassessed and is not the intended commercial report quality.
- Real Google authentication was preserved but not exercised; browser fixtures use disposable synthetic identities. No real users, resumes, microphones, account allowances or payments were used or modified.
- The lexical source validator is conservative and is not a general semantic proof against every unsupported assumption. The reported repros and approved negative cases are fixed without replacing the AI adapter with a topic bank. A separately authorized live quality evaluation remains necessary.
- Browser capture validates connected controls and responsive layouts; it is not a comprehensive accessibility audit or real speaker test. The general room was entered with mocks but its real conversation was not exercised.
- Prior JSON multi-writer/save-off response-loss recovery limitations and production startup/flag guards remain unchanged. No launch decision is implied. Legacy acknowledgement counters are outside this repair scope.
- The live replay runner was not changed. Its prior measurement gaps remain: per-invocation rather than cumulative spend/usage accounting, empty hard source fields in some replay inputs, proposal validation without actual voice delivery, and no interactive conversation evidence. Do not use these offline logs as live replay acceptance.

## Preservation and rollback

Existing staged/unstaged repository work is preserved; `source/` contains changed snapshots and four relevant unchanged dependencies, not the whole application. The manifest hashes packet contents. No dependencies, models, production flags, deployment, billing, migrations, commits or pushes changed. Follow LOCAL_RUN.md for mode rollback and selective source rollback. Do not reset the dirty repositories.
