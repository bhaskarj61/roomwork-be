# Alex local reset — PARTIAL / STOPPED

20 December 2026. Fresh narrow reset pass authorized by Roomwork_Alex_Reset.md. Previous voice repair and existing dirty repositories preserved. No paid/provider call, microphone, real resume/account, preview, credit or deployment operation. No Phase 1D.

## Effective local mode

Both API `/v1/realtime/status` on 8083 and actual web `/api/realtime/status` on 8082 report A=true B=true C=true. The served client has no VITE_API_URL override and uses `/api`; its existing Vite target is 8083 `/v1`. The controlled C path is still selected. The general path remains selected by the repository only when all three flags are false, as existing guard tests establish. No normal API process was restarted: idle status of all possible sessions could not be established safely. Do not interrupt an interview.

To restore the earlier native-Realtime-audio development baseline, stop only the API's own terminal with Ctrl+C when idle, then:

```sh
cd /Users/bhaskarjoshi/Documents/roomwork/interview-coach-api
nvm use 24
ROOMWORK_PHASE1A=false ROOMWORK_PHASE1B=false ROOMWORK_PHASE1C=false npm run dev
```

Verify both routes have three false flags, then freshly reload http://localhost:8082/prepare. Do not play a preview or start an interview during this offline reset. Those actions can call the provider in general mode. Later comparison must use fictional details. General mode has no controlled pre-speech text approval, retains its prior transcription hint, can share supplied notes/JD and has a different report. This is not an exact historical-build reconstruction or a paid launch.

## Reproduction and narrow changes

`before.log` reproduced a four-word identity as a project title, a name correction flowing to a technical fallback, and older controlled mute leaving the outgoing track enabled.

Project extraction now removes identity/contact/role/employer-only lines and requires described behaviour or supporting project details before offering a selection. Names are not spoken merely because a first line or consent exists. A neutral opening asks which project to walk through when context is unclear. However this stricter filtering remains incomplete: it rejects an existing valid description.

Explicit and noisy name corrections withdraw shared context and use the approved apology/project question without becoming assessable answers. Replacement descriptions are elicited without treating the correction as engineering evidence. Original invalid identity questions are excluded from report input; independently valid candidate answers remain.

Microphone gating is now applied in all controlled versions, with user mute independent from C temporary playback gating. The controller uses a microphone lease to stop a grant arriving after setup cancellation/navigation. No real microphone requested during verification.

After detected speech stops, a missing-final timer gives Try again / Type answer recovery by five seconds without advancing the question. Transcription failures and empty finals get recovery. A speech-start alone does not run that failure timer. Quiet idle shows a mic-check option. Diagnostics use synthetic IDs/timing/gate state, not permanent transcript/audio logging.

The original pending-answer cancellation assertion now passes unchanged: lifecycle callbacks are simulated explicitly, and server acceptance is acknowledged separately from a cancelled proposal result. The UI retains the accepted answer even when its obsolete follow-up is cancelled.

## Actual verification

- Initial narrow tests: 4/4 passed after edits (`targeted-first.log`).
- Existing pending cancellation first failed on missing retained accepted answer; after the acceptance-ack fix it passed (`pending-first.log`, `pending-after.log`). No assertion weakened.
- Conversation checks first 3/4: valid architecture-decision question was rejected by generic noun-head validation. Generic decision/choice/challenge/assumption terms were normalized as interview grammar, not domain entities; next run 4/4 passed (`conversation-after.log`).
- Full frontend first 55/57: two new mode tests incorrectly changed a C transport into A after constructing C playback. Fixed synthetic credential mode at creation, preserving actual track assertions. Full frontend then **57/57**, 0 failed/skipped (`web-after.log`), including 5-second missing-final recovery, failed transcription, thinking pause, late microphone grant and three controlled mute combinations.
- Full API first **283/285**, second **284/285**, 0 skipped. Structural nominal-project regression was repaired, but the M-case route suite still fails at preparation (`api-after.log`). The first project in that case is “The earlier search project used remote suggestions.” The generic description filter's predicate recognition is too strict for this valid past-tense description. No fixture sentence was added to runtime logic. **Two failing full API passes trigger STOP.**
- Build, PostgreSQL recovery rerun, browser screenshots and real sound/device verification NOT RUN in this pass. Previous completed evidence is historical, not proof of this changed revision.

## Actual conversations and report

See `conversations.json` for route output, eligible report input, provider-boundary input and report excerpts. These use scripted providers, not live intelligence.

Workbench: neutral opening → candidate says “That's my name, not a project.” → Alex “Sorry, I got that wrong. Which project should we discuss?” → candidate “I worked on frontend architecture for the browser workbench.” → Alex asks toughest architecture decision → candidate thinking pause → same question remains → candidate “I moved our shared components into a library.” → Alex asks a marked hypothetical about a team unable to upgrade. Feedback quotes the shared-components answer. The identity correction and thinking pause are absent from the serialized report and do not count toward assessment.

Image relay: same neutral opening → candidate only reviewed design and challenged ordering assumptions → Alex asks which assumption they challenged. Feedback quotes that review contribution, without assigning implementation ownership.

Missing/failed transcription is exercised through the actual transport handler with fake peer/media and callback timers; it sends no candidate turn or grading input. Those checks are in the full frontend log. The existing false-only save on/off API tests passed inside the API suite and use the unchanged empty-report/reservation-release path.

## Open blockers / next pass

Fix the structural project filter without hardcoding project sentences or swallowing identity blocks, then rerun the failed API test and affected full checks under fresh authorization. The broader unresolved voice-repair device, playback/recovery and end-to-end React coverage remains on record; no offline voice/model sounds-human claim. Do not use the partial controlled build for a real interview. No permanent transcript logs or live pilot.

The microphone gate and inferred audio timestamp mapping, full multi-segment/recovery cases and real first-word/no-cutoff behaviour still require the separate authorized device gate. Preserve all prior failure logs.

## Rollback

Use all-three-flags-false process environment above to keep incomplete controlled code out of normal use; no .env edit. Source rollback needs selective review of this packet and prior source snapshots because both repositories have substantial pre-existing staged/unstaged changes. Do not run git reset or overwrite repositories.
