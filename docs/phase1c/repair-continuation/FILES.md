# Source inventory

Changed during this continuation (not the whole dirty working tree):

- `interview-coach-api/src/application/adaptive-screen.js`
- `interview-coach-api/src/domain/adaptive-validation.js`
- `interview-coach-api/test/phase1c.test.js`
- `interview-coach-api/test/phase1c-test-harness.mjs`
- `interview-coach-api/test/phase1c-continuation.test.js`
- `interview-coach-api/test/phase1c-repair.test.js`
- `interview-coach-api/test/phase1c-browser-server.mjs`
- `interview-coach-web/src/interview/controlled-transport.js`
- `interview-coach-web/src/interview/async-run-scope.js`
- `interview-coach-web/src/components/ControlledExperience.jsx`
- `interview-coach-web/src/components/ProjectScreen.jsx`
- `interview-coach-web/src/project-screen.css`
- `interview-coach-web/test/adaptive-transport.test.js`
- `interview-coach-web/test/async-run-scope.test.js`

Relevant pre-existing dependencies copied unchanged this pass:

- `interview-coach-api/src/domain/adaptive-memory.js`
- `interview-coach-api/src/application/open-project-preparation.js`
- `interview-coach-api/src/routes/interviews.js`
- `interview-coach-api/test/phase1c-fixtures.js`

Snapshots are under `source/`. `paused-to-completed.patch` compares files available in the preserved paused snapshots; it is not a complete repository patch and excludes new files with no prior snapshot. Existing staged and unstaged work remains intact. No commit, push, dependency or production configuration change.
