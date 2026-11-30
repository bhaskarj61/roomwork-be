# Roomwork local API foundation

Fastify API split into route, application-service, domain, and repository layers. Local email/password accounts are stored in `data/auth-store.json`; passwords use scrypt hashes and login sessions use opaque HttpOnly cookies. Interview sessions remain in memory. The JSON account adapter and in-memory interview repository are local-development components, not production storage. The Realtime API endpoint issues short-lived browser credentials; the permanent OpenAI key is read only by this backend. Logs include route/status metadata only, not user text.

## Run locally

Use Node 24. Copy `.env.example` to `.env`, add your OpenAI API key to `OPENAI_API_KEY` and your Google OAuth Web client ID to `GOOGLE_CLIENT_ID`, then run `npm install` and `npm run dev`. In Google Cloud Console, authorize `http://localhost:8082` as a JavaScript origin for that Web client. The Google client ID is public; never put the OpenAI API key in the frontend or share it in chat. The dev command loads `.env`; the API binds to `127.0.0.1:8083`. In a second terminal, serve `../interview-coach-web` at `http://localhost:8082` with `python3 -m http.server 8082 --bind 127.0.0.1`. Open `http://localhost:8082`. Grant microphone access, confirm the speaker, accept the audio-sharing notice, then start a live WebRTC interview. The interviewer begins speaking and adapts follow-ups to the candidate's answers.

The Realtime session uses OpenAI's speech-to-speech model. Résumé notes are sent as session instructions only after the user agrees in the audio setup. Voice audio is streamed live to OpenAI. The current transcript is held in the browser tab and cleared on leaving. Roomwork is an AI-powered technical interview preparation product. It helps software developers build interview readiness through role-aware voice interviews and transcript-based coaching.

## Accounts in this local build

Sign in with Google from the website; the backend validates Google's ID-token signature, audience, verified email, and one-time nonce before creating a local session. A local email/password option remains for development accounts. Account records are stored in the ignored local JSON file. Sessions belong to the signed-in user, but interview transcripts and reports are not saved to the account.

## Before production

Do not deploy this local auth adapter. The API intentionally refuses to start with `NODE_ENV=production` until a production repository is configured. Before release, replace the JSON account store and in-memory interview repository with a transactional database, add verified email and password recovery, session revocation/rotation, production HTTPS and secure cookies, account deletion and data export, abuse/usage limits, and privacy disclosures. Avoid storing resume text or transcripts beyond the retention users explicitly agree to. Keep audio-sharing disclosure and the server-only OpenAI key.

## Phase 2: reports, preparation and feedback (local)

Use Node 24 (`nvm use 24`). Restart the API and refresh the frontend after upgrading.
Open `http://localhost:8082/progress.html` after Google sign-in, or use **My preparation**.
Before an interview, select **Save my report and progress** to retain the debrief and selected evidence excerpts. The default is off. Full transcripts, audio and PDF files are not written to the readiness store. Saved data can be deleted from My preparation.

- Storage: `READINESS_STORE_PATH`, default `./data/readiness-store.json`; created automatically with schema version 1 and private file permissions. No existing auth/allowance files are migrated or reset.
- Admin: set `ADMIN_EMAILS` in your local `.env` to a comma-separated list of your verified Google sign-in emails, then restart. The feedback inbox appears on My preparation only for those accounts. Empty allowlist denies all admin requests. No admin permissions are assigned by the browser.
- Text practice: up to three successful assessments per rolling 24 hours per account; one immutable result per task. Failed generation releases its reservation. Practice uses the configured report model and incurs API costs when actually used.
- API: authenticated `GET /v1/readiness`, `POST /v1/readiness/target`, `POST /v1/readiness/tasks/:id`, `POST /v1/readiness/tasks/:id/practice`, `DELETE /v1/readiness`, `POST /v1/feedback`. Allowlisted admin endpoints: `GET /v1/admin/feedback`, `POST /v1/admin/feedback/:id`.
- Progress uses the last five scored observations per dimension with increasing recency weights. Topic coverage tracks project, fundamentals, scenario and reflection; the aggregate stays hidden below 60% coverage. Scores are observed feedback, not hiring probabilities. Reports use rubric `readiness-v1`; incompatible versions are excluded.
- Tasks use the account timezone, interview date and daily minutes. No date means a rolling seven-day plan; completed tasks and manual reschedules are retained. Manual completion does not create a skill rating. Text assessment creates a new saved observation.
- Feedback stores rating, category, optional message, status and an account ID for ownership/deletion; it does not attach resumes or the full transcript.

Run `node --test test/*.test.js` with Node 24. Tests use disposable stores and mocked model/browser events. The JSON adapter remains single-process and development-only; production database, backup/restore, monitoring and global spending controls remain Phase 3 work. No payments or production deployment are enabled.

## Local PostgreSQL foundation

Requires Node 24. From this API folder, run:

```sh
nvm use 24
npm install
npm run db:local
```

Keep this terminal open. In a second terminal in this API folder:

```sh
nvm use 24
npm run db:check
```

The project-local development launcher runs real PostgreSQL 17 on `127.0.0.1:5433`, creates `roomwork_local` and a non-superuser `roomwork_app`, and adds DATABASE_URL to the ignored .env without changing other settings. Credentials and database files stay in ignored data/. Ctrl+C stops it without removing saved data; rerun db:local to restart. It refuses to overwrite a different DATABASE_URL. Do not run this launcher on Render; use managed PostgreSQL there.

A connection pool is available in src/infrastructure/database/pool.js. db:check verifies reads and temporary-table writes without changing app data or printing credentials. Existing repositories still use JSON: authentication, credits, readiness and active-session migration are separate next steps. Do not deploy the JSON backend as production merely because DATABASE_URL exists.

If initdb reports `could not create shared memory segment: Operation not permitted` in an agent sandbox, run db:local from your normal Mac terminal. Two sandbox startup attempts failed with this restriction; no connection or PostgreSQL migration has yet been verified.

## Authentication migration to PostgreSQL

Only accounts, login sessions and Google sign-in challenges move in this step. Plans, readiness and interview state remain on their original adapters. User IDs are preserved, so those adapters still reference the same accounts. Production startup remains disabled.

For a new installation/migration, stop the API (leave PostgreSQL running), then:

```sh
npm run db:migrate
npm run db:import-auth
```

Set `AUTH_STORAGE=postgres` in the ignored `.env`, then `npm run dev`. DATABASE_URL must point to the migrated database. Startup fails instead of silently falling back to JSON if the database is unavailable. Google client configuration and cookies are unchanged.

The importer preserves user IDs, Google identity bindings, legacy password hashes and unexpired hashed login sessions. It saves a private `.pre-postgres-backup` alongside the JSON source, imports within one transaction, and records completion in data_imports. Conflicts roll back the import. Repeating it does not restore deleted/login-expired sessions. Do not continue writing to JSON after switching; it is now a historical backup, not a synchronised second database.

`npm run test:postgres` tests against a temporary isolated schema in the configured database and removes that schema afterward. Run locally, not against production. Existing tests remain `node --test test/*.test.js`. Applied SQL migration files are immutable; add a new numbered file for future schema changes.

This machine's import completed on 2026-11-30 and AUTH_STORAGE is set to postgres locally. Restart the usual API process once, while keeping db:local running.
