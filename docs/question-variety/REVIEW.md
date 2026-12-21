# General Alex question variety — 20 December 2026

Implemented only in the restored ordinary interview. No experimental flow was enabled. No process restart, environment edit, live session, real account, database change, deployment or provider call was performed.

## Before / after

| Area | Before | After |
|---|---|---|
| Opening | Neutral project/responsibility opener; generic first probe | Same neutral opener. After the candidate answers, one of contribution, design involvement or result verification guides the substantive probe |
| Selection | Weighted bank; process memory excludes every planned identifier | Ordinary mode samples highest-relevance eligible families; planned identifiers do not become cross-session delivery history |
| Follow-up | Generic request for a concrete detail | Includes latest complete answer as quoted data; reviewer ownership and already-mentioned concerns receive explicit guidance |
| Repeat / clarification / focused retry | Existing handling | Preserved; no new selection on these paths |
| Restart | Process history disappears | No invented persisted history; random eligible choices remain possible after restart |

## Evidence

- `before.json`: six baseline plans and actual director instructions, captured before application edits: three same-candidate sessions, then a newly instantiated test service/director simulating restart.
- `after.json`: equivalent six post-change captures. Both captures use controlled draws 0, .4 and .8. This exercises the alternatives reproducibly; it is not a measured real-world repetition rate. The exact same draws after restart intentionally reproduce the same choices.
- Baseline planned topic pairs: state/async, rendering/security, forms/testing. After: state/async, accessibility/rendering, delivery/realtime. The synthetic context has no matching bank terms, so these are equally relevant choices.
- After substantive focus: contribution, design, verification. The project opener itself remains unchanged, as allowed by the brief.
- `simulatedSpeakerInstruction` evaluates the **unchanged actual frontend follow-up instruction assignment**, with the captured backend directive and synthetic reference context. This is offline instruction evidence, not proof of delivered speech.
- `other-roles.json`: backend/full-stack plans and director return values for the same synthetic confirmation. No canned spoken answers were manufactured.
- `tests.txt`: **95 passed, 0 failed, 0 skipped**. Includes all nine role/experience combinations through the actual Fastify session route, ownership, repeated/partial events, interruption, restart, scarce choices, role relevance, distinct answers, closure, free cap and focused retry. No account storage methods are provided in the save-off route fixture; unexpected storage access would fail.

## Root causes and execution path

1. `InterviewService.start` previously appended both selected bank IDs to process memory at planning time. A plan was incorrectly used as evidence of delivery. Ordinary mode no longer does that. Legacy/experimental callers remain unchanged.
2. `createRound` always supplied a responsibility opener and the director always gave a generic follow-up directive. A new content-only `openingFocus` is selected. The opener invites the candidate to establish the project; no résumé parsing or name-to-project conversion was added.
3. `selectRoleQuestions` previously excluded recent IDs before ranking relevance. Ordinary mode first preserves the most relevant families, then samples among eligible choices. When explicitly supplied trusted exhausted IDs, it selects the least recently represented suitable ID. **The live ordinary route does not currently have trusted delivered IDs to supply.**
4. `InterviewDirector.turn` now attaches answer-grounded content guidance only after a final substantive answer in ordinary non-focused mode. Existing command classification, stage thresholds, probe caps, deadlines, event deduplication and closure remain intact. Additional bank choices use the same relevance-first selection rather than always choosing the first remaining entry.
5. The web controller's opening at `connectRealtime` and follow-up at `flushCandidateResponse` were inspected. Neither frontend instructions, voice style, model, microphone nor response timing were edited. The follow-up envelope already accepts the director's content directive.

## Important limitation: previous two saved interviews

Existing saved ordinary interview records do not contain reliable delivered family identifiers. The general Realtime speaker freely rephrases questions; a planned ID or an instruction alone does not prove delivery. Per the brief's explicit fallback, no delivery was inferred and no additional transcript, résumé or audio was stored. Thus **previous-two-saved-interview avoidance is not implemented**, and repeats remain possible, especially for a uniquely relevant family. There is no persistent rotation to survive restart or require deletion. Save-off and interrupted sessions create no new history through this feature.

This is not a claim of complete cross-session anti-repetition. Reliable delivery attribution would need a separately agreed tracking contract before that can be enabled safely. Account isolation remains intact and selection is not globally rotated between users.

## Scope, costs and verification limits

No reports, payments, UI, preparation flow, production flags, paused Phase 1A/B/C repair or accent comparison changed. No additional AI calls introduced. The new directive quotes the already bounded final answer (up to the existing 12,000-character input limit), increasing prompt text; live token use and latency were not measured. Offline assertions verify instructions, not that the live speaker obeys them. No live voice or desktop/mobile visual test was performed because there is no UI change and the brief forbids live AI.

The previously paused broader Phase 1C suite was not rerun or represented as passing. Two evidence-utility path mistakes were corrected after diagnosis; application checks above passed without failure.

## Changed source files

- `src/domain/general-question-variety.js` — content-only focus/guidance.
- `src/domain/interview.js` — optional ordinary focus metadata.
- `src/domain/question-bank.js` — opt-in relevance-first selection.
- `src/application/interview-service.js` — ordinary-mode isolation, no planned-as-delivered history.
- `src/application/interview-director.js` — opt-in content guidance and additional-topic choice.
- `src/routes/interviews.js` — enables the option only for the existing flag-off flow.
- `test/general-question-variety.test.js` — focused regressions.

## Reproduce / rollback

Run from `interview-coach-api` with Node 24:

```sh
node --test test/general-question-variety.test.js test/question-selection.test.js test/interview-director.test.js test/interview-closing.test.js test/conversation-intent.test.js
```

No need to start the app or load `.env`. `capture.mjs` can capture the current implementation; it cannot recreate the historical before state after edits. Do not overwrite the baseline.

For a narrow rollback, remove `ordinary: !phase1A` from the route's `service.start` argument: callers then take the preserved legacy branch and the director's new option remains false. Do not reset or restore whole files: this working tree contains earlier unrelated work. Remove the isolated source/test additions only after reviewing the narrowly scoped diff.
