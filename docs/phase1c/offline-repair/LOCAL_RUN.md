# Local modes — commands for the operator; not executed by this repair

Normal web: 8082. Normal API: 8083. Existing isolated synthetic browser harness: 8092/8093, disposable identities/stores and mocked provider/speech. Never confuse that harness with the real local app.

Current real API is general (all flags false). Before restarting, stop only the corresponding API terminal with Ctrl+C; do not kill unrelated Node processes.

## Normal development Phase 1C

This working-tree repair is PARTIAL. Complete its pending checks before using it for a real interview. Running a real interview with a configured provider can incur charges; this task made none.

API terminal:
```sh
cd /Users/bhaskarjoshi/Documents/roomwork/interview-coach-api
nvm use 24
ROOMWORK_PHASE1A=true ROOMWORK_PHASE1B=true ROOMWORK_PHASE1C=true npm run dev
```
Web terminal (stop its existing Vite process first):
```sh
cd /Users/bhaskarjoshi/Documents/roomwork/interview-coach-web
nvm use 24
npm run dev
```
Read-only status:
```sh
curl http://127.0.0.1:8083/v1/realtime/status
```
All three flags must be true. Open http://localhost:8082/prepare using an origin allowed by existing Google configuration. Select role/level; add synthetic project notes; select the intended excerpt. Preparation permission and follow-up context permission are independent of saving. Declining optional provider preparation must retain the local excerpt path. Continue to audio setup and explicitly consent to interview processing. A fresh `/v1/sessions` response must have phase1A/phase1C true. Approved screen lines use open→claim→delivered; controlled feedback uses projectScreen with no numeric ratings. These full UI steps were not re-verified after this partial repair.

## Offline synthetic UI harness

For a later authorised verification pass only (not run in this pass):
```sh
cd /Users/bhaskarjoshi/Documents/roomwork/interview-coach-api
nvm use 24
node test/phase1c-browser-server.mjs
```
Visit http://127.0.0.1:8092/prepare. This is explicitly a test harness, not real AI or real microphone validation. Ctrl+C stops it. Its OFF option disables C only, retaining A/B; it is not a general-flow comparison.

## Operational rollback to current general mode

Stop the API in its own terminal and run:
```sh
ROOMWORK_PHASE1A=false ROOMWORK_PHASE1B=false ROOMWORK_PHASE1C=false npm run dev
```
Check `/v1/realtime/status` again. No need to alter credentials, account data, plans, or production configuration. No automated source rollback is supplied because prior dirty work must be preserved.
