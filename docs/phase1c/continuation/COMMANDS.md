# Executed verification and optional later replay

Node used: `/Users/bhaskarjoshi/.nvm/versions/node/v24.22.1/bin/node`.

From API (capture directory created before redirection):

```sh
mkdir -p docs/phase1c/continuation
PHASE1C_CAPTURE=$PWD/docs/phase1c/continuation node --test test/phase1c.test.js
ROOMWORK_PHASE1_ACCEPTANCE=/Users/bhaskarjoshi/Downloads/Roomwork_Phase1/Acceptance.json ROOMWORK_PHASE1_EXAMPLES=/Users/bhaskarjoshi/Downloads/Roomwork_Phase1/Examples.json ROOMWORK_PHASE1_RESULTS=$PWD/docs/phase1c/continuation/acceptance.json ROOMWORK_PHASE1_HTTP_CAPTURE=$PWD/docs/phase1c/continuation/original-18.json PHASE1B_CAPTURE=$PWD/docs/phase1c/continuation/phase1b-off.json PHASE1C_CAPTURE=$PWD/docs/phase1c/continuation RECOVERY_CAPTURE=$PWD/docs/phase1c/continuation/recovery-json node --test test/*.test.js
RECOVERY_CAPTURE=$PWD/docs/phase1c/continuation/recovery-postgres node --env-file-if-exists=.env --test test/postgres-*.integration.js
git diff --check
git diff --cached --check
```

The absolute Acceptance/Examples paths identify the authorised local fixtures in this checkout; the evidence ZIP includes resulting captures. Node exit codes were preserved (no pipe-to-tail masking). Logs are separate per run.

From web:

```sh
PHASE1C_WEB_CAPTURE=../interview-coach-api/docs/phase1c/continuation node --test test/*.test.js
npm run build
git diff --check
git diff --cached --check
```

The connected browser runner was `node test/phase1c-browser-server.mjs`, then the same runner with `PHASE1C_BROWSER_OFF=true`. It binds 127.0.0.1:8092/8093 using disposable synthetic stores and simulated provider/media boundaries. It was stopped. No real API key or account was used. Tests are JavaScript; no configured typecheck command exists.

## Later live evaluation — NOT RUN / NOT AUTHORISED BY THIS TASK

The operator must separately authorise charges and supply safe synthetic context JSON (role, level, latest final answer/id, paired question, eligible prior evidence, tasks/exclusions/corrections). Expected answers and reference questions stay in a separate human-review file, never provider input. Use the existing configured report model; do not change models for the evaluation.

```sh
# Only after explicit separate approval; incurs provider API cost.
# Export the existing API key securely; do not put it in shell history or this file.
export ROOMWORK_ENABLE_LIVE_EVAL=true
export ROOMWORK_LIVE_EVAL_CAP=12
# OPENAI_REPORT_MODEL must be set explicitly to the existing configured value.
node scripts/phase1c-live-replay.js synthetic-contexts.json live-evaluation.json
```

Refuses missing enablement, missing/non-integer/out-of-range cap, more input contexts than cap, and expected-answer fields. Hard cap 1–50, one request per context, 3.5-second signal, no account, Roomwork credits or payments. Refusal/cap behavior was tested with an injected simulated provider. Never reuse captured expected fixture replies as inputs.

A human must review at least five of six successful **generated** answer swaps, sustained threads in FE/BE/FS, and zero critical privacy/ownership/stale-delivery/unsupported-grading failures. Mark failed/timeout/fallback calls accurately. This offline packet does not satisfy that live quality gate.
