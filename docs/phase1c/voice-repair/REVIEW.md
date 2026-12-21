# Alex voice repair — PARTIAL / STOPPED

20 December 2026. The standing two-failure rule was reached. No further implementation, tests, browser capture or native microphone/speaker verification ran after the second failure. This is not the completed repair or a release-ready build. Existing prior work remains preserved. No paid AI calls, deployment, production flag, allowance, model or payment changes.

## Reproduced before editing

`before.log`: the real transport data-channel callback with synthetic peer/media/speech processed noise during an unfinished question. Stops increased from 1 to 4, and a partial echo could enter as a candidate turn. A second reproduction showed the mic still enabled after speak() was called with no lifecycle callback. These establish a software event defect; no audio recording/device trigger has been established. The attached brief describes a recording with no audio track; this task did not receive or independently inspect that recording.

## Partial implementation

- Phase 1C playback lifecycle, temporary candidate-track gate separate from user mute, callback-driven speaking/listening, explicit Answer now, watchdog, terminal diagnostics, original audio-item windows and uncertain-answer confirmation. Legacy non-C interruption branch retained.
- Local native-English adapter exposes actual start/end/error/interruption callbacks. Hear Alex uses the same adapter and fixed approved preview line, with no provider or microphone request.
- Server audio provenance/queued-playback checks, candidate-origin rejection before commit, removal of fixed technology transcription prompt in C only.
- Grounded fallback selection and structured instructions; shared short project name opening; no made-up check when no check established.
- Empty feedback copy removes practice advice when there is no usable evidence. Existing reservation release path retained and checked.

All are incomplete pending regressions and connected verification. In particular do not infer real sound, echo cancellation, microphone quality, first-word preservation or no-cutoff reliability from these simulator results.

## Executed evidence

- New transport targeted suite: 15/15 passed, `targeted-first.log`. Real channel callback; fake speech lifecycle explicitly ends separately from speak(). Includes silent playback/noise, partial/full/punctuated echo, short answers, hint repetition, uncertain confirmation, Answer now/mute, repeat, stale callbacks and delayed input timestamp.
- New API targeted suite: first 6/8; fixed duplicate-opening fallback causing an unwanted topic switch; then 8/8 passed, `api-targeted-after.log`. Includes save on/off false-only release, no provider/report calls for empty evidence, one valid answer among false inputs, one report quote, no fixed transcription hint, grounded fallbacks. Raw synthetic payloads: `api-traces.json`.
- Full frontend first: 47/49. A routing test was run from the root instead of the frontend cwd and returned 404; a pending-answer cancellation regression also failed.
- Full frontend second: 48/49 in correct frontend cwd. Pending-answer cancellation still fails: expected 1 spoken question, actual 2. See `web-after.log`.
- Intended pre-second-run fixture/related server update did NOT apply: Python used a root-relative path while executing inside the frontend cwd. FileNotFoundError was printed, but the shell continued to tests. This was an execution mistake. No third attempt made.

The remaining failure starts the fixture voice with speak() but no real end callback. C now correctly holds the playback gate until a terminal callback; therefore the synthetic speech_started event is rejected as occurring during playback rather than cancelling the pending proposal. The fixture must explicitly emit start/end callbacks before simulating candidate speech. Inspect server revision handling for a fresh audio start while a proposal is pending as well; any fix must retain completed evidence and cancellation assertions. No assertions were weakened and no expected count was increased.

## Outstanding

1. Correct the intended fixture update with verified paths; diagnose and repair any real pending-proposal cancellation/revision defect. Fresh authorization required before retry.
2. Complete server/client provenance and legitimate multi-segment integration coverage, including unbound/historical events, skip, expiry, withdrawal, disconnect/reconnect and stale account results.
3. Run existing API/34 acceptance/original and prepared/adaptive role paths, PostgreSQL recovery, frontend and build checks.
4. Connected React desktop/mobile speaking/listening/recovery/empty feedback screenshots and false-only / mixed-input flows. No screenshots were captured this pass.
5. Generate actual end-to-end diagnostic traces including terminal timing/gate/stop reasons and validate all intended behaviors.
6. Separately authorized real-device gate: speakers/headphones, quiet/normal noise, immediate reply and explicit interruption, ten questions per audio route with no unintended cutoffs/false You entries/false report quotes. NOT RUN.

## Rollback and local use

Normal app processes were not explicitly stopped/restarted and flags were not changed. Source edits in a watched checkout may hot-reload; do not treat the current C repair as verified. To temporarily return to the earlier general mode, stop only your backend terminal and run its existing dev command with ROOMWORK_PHASE1A=false ROOMWORK_PHASE1B=false ROOMWORK_PHASE1C=false. This changes only your process environment. Do not reset the dirty repositories.

For source rollback compare this packet's snapshots against the prior `docs/phase1c/repair-continuation/source/` snapshots. That prior packet does not contain every baseline file (notably local-screen-voice.js and controller.js); selective review is required. No automatic destructive rollback was performed. Resume only after a fresh authorized pass.
