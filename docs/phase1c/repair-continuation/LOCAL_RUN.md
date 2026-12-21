# Run the new Alex locally

## Your normal development application (8082 / 8083)

The inspected app uses `/api` on Vite 8082, proxied to `http://127.0.0.1:8083/v1`. The normal backend reported Phase 1A, 1B and 1C **all false**. It therefore runs the general path. That observation explains the flow mismatch; the historical recording's exact code revision and flags remain unknown. No normal service was stopped or reconfigured by this verification.

1. In the terminal that owns the old backend, press **Ctrl+C** once. Do not kill all Node processes.
2. Start the backend with these development-only flags (they do not edit `.env`):

```sh
cd /Users/bhaskarjoshi/Documents/roomwork/interview-coach-api
nvm use 24
ROOMWORK_PHASE1A=true ROOMWORK_PHASE1B=true ROOMWORK_PHASE1C=true npm run dev
```

3. Keep the existing frontend running, or in a separate terminal start it:

```sh
cd /Users/bhaskarjoshi/Documents/roomwork/interview-coach-web
nvm use 24
npm run dev
```

Use the printed 8082 address. If Vite says another process owns the project, use that process's URL or stop that terminal first; do not bypass the lock to create competing servers.

4. Confirm the flags:

```sh
curl http://127.0.0.1:8083/v1/realtime/status
```

`phase1A`, `phase1B` and `phase1C` must all be `true`; provider configuration must be ready for real voice. Open `http://localhost:8082/prepare`, using the origin already authorized for Google sign-in. Select a track and experience, then a project/manual entry or fictional fallback. Preparation sharing, future follow-up sharing, save-progress and interview-audio consent remain separate. The controlled path opens with a neutral project question, uses server approval/claim/delivered, and returns a score-free project report. A new free session has a 240-second maximum; paid pack limits were not changed.

These normal-server steps can use your real configured AI provider when you start an interview. **No real interview or paid call was initiated during this task.** For cost-free inspection use the isolated synthetic server below.

## Cost-free synthetic verification UI (8092 / 8093)

Stop any previous synthetic runner's terminal, then:

```sh
cd /Users/bhaskarjoshi/Documents/roomwork/interview-coach-api
nvm use 24
node test/phase1c-browser-server.mjs
```

Open `http://127.0.0.1:8092`. Synthetic account, provider, microphone and speech doubles are intentional; this does not prove real Google or audio quality. To compare truly all-off general mode, stop that runner and start:

```sh
PHASE1C_BROWSER_GENERAL=true node test/phase1c-browser-server.mjs
```

The older `PHASE1C_BROWSER_OFF` option only disables C and is not a true all-off comparison. Synthetic runners used for captures were stopped after verification.

## Rollback

To return to general mode, stop only your backend terminal and run:

```sh
ROOMWORK_PHASE1A=false ROOMWORK_PHASE1B=false ROOMWORK_PHASE1C=false npm run dev
```

No production flag, database allowance, dependency, payment or schema change requires rollback. Source rollback must preserve the pre-existing dirty tree: review `FILES.md` and `paused-to-completed.patch` and selectively reverse only this continuation's changes. Do not use `git reset --hard`, replace the entire repository, or blindly apply a patch over later work. The 11 paused snapshots remain in the prior offline-repair directory.
