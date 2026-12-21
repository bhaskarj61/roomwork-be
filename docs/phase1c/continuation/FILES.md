# Phase 1C file review

The working trees were already dirty, with staged Phase 1A/1B/recovery work. Nothing was reset or committed. These are Phase 1C implementation and continuation review files, not a claim that every dirty file was changed in this pass.

- [interview-coach-api/src/config.js](source/interview-coach-api/src/config.js)
- [interview-coach-api/src/routes/interviews.js](source/interview-coach-api/src/routes/interviews.js)
- [interview-coach-api/src/application/adaptive-proposal.js](source/interview-coach-api/src/application/adaptive-proposal.js)
- [interview-coach-api/src/application/adaptive-screen.js](source/interview-coach-api/src/application/adaptive-screen.js)
- [interview-coach-api/src/application/open-project-preparation.js](source/interview-coach-api/src/application/open-project-preparation.js)
- [interview-coach-api/src/domain/adaptive-validation.js](source/interview-coach-api/src/domain/adaptive-validation.js)
- [interview-coach-api/src/domain/adaptive-memory.js](source/interview-coach-api/src/domain/adaptive-memory.js)
- [interview-coach-api/scripts/phase1c-live-replay.js](source/interview-coach-api/scripts/phase1c-live-replay.js)
- [interview-coach-api/test/phase1c.test.js](source/interview-coach-api/test/phase1c.test.js)
- [interview-coach-api/test/phase1c-fixtures.js](source/interview-coach-api/test/phase1c-fixtures.js)
- [interview-coach-api/test/phase1c-browser-server.mjs](source/interview-coach-api/test/phase1c-browser-server.mjs)
- [interview-coach-web/src/components/ProjectPreparation.jsx](source/interview-coach-web/src/components/ProjectPreparation.jsx)
- [interview-coach-web/src/interview/controller.js](source/interview-coach-web/src/interview/controller.js)
- [interview-coach-web/src/interview/controlled-transport.js](source/interview-coach-web/src/interview/controlled-transport.js)
- [interview-coach-web/src/project-preparation.css](source/interview-coach-web/src/project-preparation.css)
- [interview-coach-web/test/adaptive-transport.test.js](source/interview-coach-web/test/adaptive-transport.test.js)

Continuation root causes: verb-gated section eligibility; later sections lost behind two choices; lexical overlap mistaken for a resolved demand; broad correction withdrawal losing independent context; preparation-only permission mistaken for ongoing context sharing; shared draft ownership; pending-generation display retention; and the planner/client timeout race. The memory syntax error introduced during this fresh pass was fixed before the first successful targeted run.

Source snapshots are for review. Rollback should use the Phase 1C capability, not overwrite the dirty repository from these snapshots.
