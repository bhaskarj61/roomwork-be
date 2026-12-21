# Roomwork · Repair Alex’s voice and interview turns

**20 December 2026 · Codex implementation prompt · Phase 1C**

Implement this repair in the current Roomwork API and web working trees. Preserve earlier work and the standing two-failure rule. Work through the implementation and offline checks. Pause the live-evaluation preflight and Phase 1D. Do not rebuild the app, deploy, commit, push, change payments, alter allowances, add a provider or make paid calls. Keep flags and production guards unchanged. Use synthetic data, disposable stores, simulated devices and blocked external traffic. Do not capture anyone’s microphone or interfere with the owner’s running app.

**Success means Alex can ask a complete question, hear the candidate’s own answer, and follow the substance of that answer.** A broken audio turn must never be used to judge the candidate.

## Reproduce the reported session first

The 5.22 pm recording shows the controlled project interview for a senior frontend engineer. It has no audio track. Confirm the actual code path and effective flags in your local test instance. Preserve these cases even if the working tree has moved on.

| Recording | Observation |
| --- | --- |
| 00–12 s | “What part?” appears under You. The list “React, Redux, JavaScript, TypeScript, WebSocket, API, SQL, accessibility.” appears twice under You and matches the transcription hint in the API snapshot. |
| 12 s | Alex asks “What result did you see when you ran that check?” The visible exchange establishes no check. This is also the first hardcoded fallback in adaptive-screen.js. |
| 35.95–36.55 s | After Skip, the view changes from Thinking to Alex is speaking at 36.15 s, then Listening by 36.55 s. Alex’s question begins “A release doubled first render time.” |
| 58 s | The report quotes “A release…” as the candidate’s answer and recommends DevTools practice. |

The completed evidence ZIP contains changed files only. In its controlled-transport.js, I replayed a synthetic speech_started event during an unfinished utterance using the data channel, a fake peer, speech sink and API. The trace was `speak → delivered → stop → stop → input-start → interrupt`. A final “A release…” caused another stop, a You row and a turn POST. Even an exact full echo had already stopped Alex before being filtered. This proves an unsafe event path. The device trigger remains unknown. Inspect the real local-screen-voice.js, which was absent from the packet. Do not assume that every cutoff is echo.

## 1 · Let Alex finish speaking

- Apply this change to the controlled Phase 1C path only. Keep one owner of playback and interruption decisions. Remove the independent destructive handling of raw speech_started events in the channel callback and handler. A detection during Alex’s playback alone must never cancel speech, invalidate a proposal, advance the revision, send input-start or interrupt, or create a candidate turn.
- For this repair, use automatic turn-taking with an explicit interruption option. From immediately before playback through its real end, gate the outgoing candidate audio track. Show **Answer now** beside Repeat while Alex speaks. It must work by pointer and keyboard. It stops Alex once, marks the question interrupted, retains the question on screen and opens the candidate turn immediately unless the user has muted. Normal replies require no button. This temporarily replaces automatic talk-over interruption during playback in 1C. Preserve genuine candidate speech during a pending proposal and cancel stale proposals promptly.
- Keep user mute independent of temporary gating. Replace the raw track toggle in ControlledExperience with a single source of truth. Never reopen a muted, closed, expired, disconnected or unauthorised mic. Handle delayed events from an earlier playback window by their original item and timing. Do not lose the first word when listening resumes. Avoid adding a fixed delay that clips fast replies.
- Bind speech events to the current session, owner, question, revision and playback attempt. Track queued, started, ended, deliberately interrupted, errored and timed out. Use actual start/end/error callbacks and a bounded watchdog. Show **Alex is speaking** only on start and **Listening** only when candidate input is actually enabled. Record one terminal outcome per attempt. In test diagnostics, include relative timings, stop caller and reason, microphone gate state, and speech event IDs. Keep audio, real transcripts, credentials and personal data out of diagnostics. Ignore stale callbacks. Keep the approved caption visible.
- Inspect the server contract for claim and delivered. Preserve required caption acknowledgement, distinguish it from completed speech and never infer successful playback from calling speak(). Do not block the event queue while awaiting audio. On failure keep the current question and show “Audio stopped. You can replay the question or answer in text.” Offer **Repeat** and the existing text input. No automatic replay or surprise audio on reconnect.
- Preserve exact server-approved text, one active speaker, text-only model output, end confirmation, Skip, Repeat, withdrawal, account boundaries and timer caps. Repeat replays the same question with no extra model call, assessment, question count or credit. Never re-enable direct assistant audio.

## 2 · Prevent false answers and false feedback

- Remove the fixed technology list from the controlled 1C transcription request in routes/interviews.js. Do not substitute a résumé, job description or question. Check the actual serialized request. Keep other paths unchanged.
- Associate each audio item with its original input window and parent question. Reject a confirmed playback echo or stale input before it enters You, controls, interview memory, model requests, evidence, reports or practice. Cover exact, partial, punctuated and delayed echoes. Ignore empty detections. Never use the current question as a silent substitute for a missing parent.
- If the origin is ambiguous, keep the question open. Offer an inline **Use this answer** or **Try again** for a plausible uncertain transcript. A clear echo needs no confirmation dialog. Keep uncertain material out of accepted history. Do not blacklist short answers, technology names, repeated words or question prefixes. A genuine “Redis”, “I only tested it”, or “A release can change bundle size” must survive. Typed answers have separate provenance. Preserve spoken controls and technical phrases like “wait for a lock”.
- Enforce eligibility on the server as well as the UI. Keep original question and segment IDs, deduplicate events and preserve legitimate multi-segment answers. Exclude unconfirmed inputs, interrupted fragments and disputed evidence from follow-up, reporting and practice. Preserve accepted answers from earlier turns.
- With zero eligible evidence, use the existing empty-report and reservation-release path. Show “We couldn’t capture a complete answer. Please check your microphone and try again.” No report generation, tailored advice, saved task or consumption for this empty case. Verify save on and off, retry and recovery. Do not rewrite billing or historical records.

## 3 · Ask a question a human interviewer would ask

Fix both the structured proposal instructions and the deterministic fallback. Inspect adaptive-screen.js, adaptive-proposal.js and adaptive-validation.js. The current first-unused fallback assumes a check happened. Require evidence for every premise. Unknown ownership calls for clarification. A decision invites a trade-off. A check that actually ran invites a result. A result already explained invites a different gap. On timeout or rejection, make the same choice from grounded, reviewed wording. Never ask the model twice. If capture failed, recover the turn instead of generating another technical question.

For a shared, confirmed project, open with its safe short name when permitted, for example “On the inspection app, what did you work on?” Otherwise ask “What part of the project was yours?” Keep the existing fictional scenario distinct. For follow-ups, use one short spoken question about a detail the candidate supplied. A brief acknowledgement is optional when it connects directly. Avoid stock praise, constant paraphrasing, stacked questions and assumed tools. Stay on the same project until a deliberate switch. Make senior questions deeper through consequences and constraints.

| Candidate just said | Example of the intended next move |
| --- | --- |
| “I moved the checkout state into Redux.” | “What made Redux a better fit for checkout?” |
| “I only tested checkout. Another team built it.” | “Which checkout failure were you most worried about?” |
| “I replayed the same order request twice.” | “What happened to the order on the second attempt?” |
| “I ignored older search responses using a request ID.” | “What happens if the newest request fails?” |

These are behavioural examples, never a production lookup table. Test unrelated frontend, backend and full-stack projects. Change only the answer and show that Alex’s next question changes in substance. Log the actual source of each test question and any fallback reason.

## 4 · Separate the sound of the voice from the cutoff

Keep the existing local English voice for development. In the existing mic check add a **Hear Alex** button using one fixed, approved preview line, “Let’s start with your project. What part did you work on?” Play through the same adapter without starting an interview, opening a new mic, sending text externally or reserving credit. Respect existing mic-check lifecycle and mute. Never treat the preview as an answer. Stop on navigation. Keep the text-only fallback when no verified local voice exists.

Do not spend this pass tuning pitch or changing the Realtime voice setting. The controlled path uses a separate local speaker. A later voice comparison will audition natural speech reading the same approved lines. No network speech synthesis in this repair.

## 5 · Return evidence I can review

1. Run the real transport through its channel callback with fake media. Show before and after for the incident. Test silent playback, noise, partial and full echo, delayed completion, hint repetition, genuine short and immediate answers, explicit interruption, mute during speech, Repeat, Skip, disconnect, end, expiry, context withdrawal and late callbacks. A simulated end event must be distinct from calling speak.
2. Run the controlled API and React flow through report with only false inputs, then with one valid answer among false inputs. Inspect the serialized follow-up and report requests, accepted conversation, report quote, practice and reservation outcome. Include a real answer that begins with the interviewer’s words. Show no false evidence and exactly one accepted turn for that answer.
3. Run relevant existing API, browser, web, PostgreSQL recovery and build checks, including prior acceptance and role paths. Use non-sensitive synthetic traces. Capture desktop and mobile for speaking, listening, recovery and empty feedback. Do not weaken tests, force a fallback, overwrite prior evidence or add permanent transcript logging.
4. Return a compact packet with changed files, actual traces, tests, screenshots, unresolved issues and rollback. Distinguish simulated audio, native speech and real microphone results. Leave unrun checks marked unverified.

**Stop after the offline repair.** Before any paid pilot, require a separately authorised device check with laptop speakers and headphones, quiet and normal room noise, immediate replies and deliberate interruption. For each audio route, complete ten uninterrupted questions with zero unintended cutoffs, zero false You entries and zero false report quotes. Check the first words of genuine replies and listen to the voice with human reviewers. A passing simulator cannot clear this gate.
