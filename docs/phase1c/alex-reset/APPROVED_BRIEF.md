# Roomwork · Restore the original Alex for local comparison

**Codex prompt · 20 December 2026**

Use this in place of the earlier broad repair continuation for this pass. Preserve all code, uncommitted work and evidence. If another pass has already started, keep its changes. No reset, checkout, deletion, deployment, production configuration change, commit, provider call, microphone capture, real résumé, credit use or payment change. Keep the standing two-failure rule. This authorises a fresh local comparison and the narrow offline fixes below.

## 1. Restore the earlier experience locally

The general interview used native Realtime audio. The controlled project interview uses approved text and local browser speech. Turning off only Phase 1C can leave browser speech active. Do not combine the speakers, change pitch, or add another interview mode.

- Inspect the running web client's actual API target and the effective status route. Verify the current repository still selects the general path with all three flags false. Use the existing general path as the development baseline. Keep the incomplete controlled path out of normal use.
- If the API is already running with all flags off, leave it alone. Otherwise restart only the identified local Roomwork development API if safe and idle. Never interrupt an active interview or unrelated process. If necessary, give the owner the exact terminal command below. Keep the existing frontend and its authorised origin. No edits to .env, shared defaults or production guards.

```bash
cd /Users/bhaskarjoshi/Documents/roomwork/interview-coach-api
nvm use 24
ROOMWORK_PHASE1A=false ROOMWORK_PHASE1B=false ROOMWORK_PHASE1C=false npm run dev
```

- Verify effective status through both the API and the web client's actual target. Report only the three flags and selected path. The previous local API status URL was http://127.0.0.1:8083/v1/realtime/status and setup was http://localhost:8082/prepare. Require a fresh page load. Do not start a session or speaker preview. Both can use the provider.
- This is a local comparison. The general path lacks the controlled path’s pre-speech wording check and uses a different report. It still has the old transcription hint and can send supplied résumé and job notes to the provider. Use fictional details only for any later authorised comparison. Do not enable it as a new paid release. Do not claim this reproduces an exact historical build.

## 2. Fix the failure shown in the 5.44 pm recording, offline only

Keep these changes inside the isolated controlled implementation, except for restoring correct mic mute across controlled versions. Use existing components, synthetic fixtures and blocked external traffic. Preserve consent and account boundaries.

**Project selection.** The recording treats the candidate’s name as a project. In the submitted code, open-project-preparation.js can turn a section’s first line into a title. adaptive-screen.js then speaks the title. Prevent résumé identity blocks, contact details, role headings and employers alone from becoming projects or provider hints. Require an actual project description and candidate-confirmed selection. Never infer validity from capitalisation, length, a heading or sharing consent alone. Keep real unfamiliar projects available. Until the topic is clear, open with “Which project would you like to walk me through?”

**Corrections.** If the candidate says “That’s my name” or a noisy transcript conveys the same correction, stop using the mistaken context immediately. Alex should say “Sorry, I got that wrong. Which project should we discuss?” If the candidate already supplied a replacement, use it directly. Keep the correction and invalid exchange out of grading, report requests, practice and progress. Preserve any independently valid engineering answer. With no usable evidence, use the existing empty-report and reservation-release path. Do not silently bill a failed interview.

**Follow-ups.** The video shows three variations of the ownership question. After “I worked on frontend architecture,” ask “What was the toughest architecture decision you faced on the frontend?” If the candidate says “I moved our shared components into a library,” ask “Suppose one team can’t upgrade right away. How would you keep their app working?” If they say they only reviewed the design, ask what they challenged. These are examples. No lookup table, invented ownership, automatic check question or repeated ownership loop. If the proposal fails, ask one grounded clarification or offer recovery.

**Listening.** At 00:55–01:41 the view stays on Listening without a new transcript. This does not establish why. Trace mic enabled, speech start and stop, final transcript, acceptance, proposal, playback and errors using only synthetic event IDs and timing. Handle transcription failure, missing finals, rejected events, disconnects and cancelled proposals. Preserve accepted answer segments. Cancel only obsolete follow-ups. After detected speech ends, show a recovery option within five seconds if no transcript or progress arrives. Offer “Try again” and “Type answer” without advancing the question. After prolonged idle listening show a quiet mic-check option. Do not interrupt a candidate who is still speaking, treat a thinking pause as failure, or score silence. Do not alter the server time cap.

**Mute.** In older controlled modes, setMuted can update the label while syncMic returns without touching the track. Test the actual outgoing track in 1A, 1A + 1B and 1A + 1B + 1C. Never show Muted while the track is enabled. Stop a late microphone grant after cancellation. Do not ask the owner to use the partial build for a real interview.

## 3. Show one conversation and its report

Use a fictional résumé with a person's name first and a real project buried in experience bullets. Exercise a mistaken project correction, one substantive answer, a pause, a continued answer and a failed transcription. Include another project and a different answer to the same opening. Use actual local handlers with test doubles, with no paid calls. Show what the app asked, what the candidate said, what went to feedback and which words were excluded. Check the existing pending-answer cancellation regression without weakening its assertions. Never claim the offline voice or model sounds human.

Return the effective local mode, short traces, the report excerpt, files changed, actual test results and open blockers. Keep the earlier unresolved playback and recovery checks on record. Stop before live testing, production changes, Phase 1D or another voice integration.
