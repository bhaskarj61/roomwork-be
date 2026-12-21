# Roomwork · Finish Phase 1C

## Codex continuation order

Resume the existing partial Phase 1C implementation in the same working trees. I authorise a fresh implementation and verification pass following the previous stop. Keep the standing two-failure rule for this new pass. Preserve the original failed logs, existing tests, consent choices, unrelated changes and Phase 1A.1 recovery. Do not restart development, repeat the architecture audit or create a new phase.

Use the original Phase 1C brief and the partial packet in the repository. This addendum resolves the project detection and context-sharing decisions. Finish every remaining Phase 1C requirement within the original limits. Keep all production guards and flags default off. Use synthetic data and simulated providers only. No real microphone recordings, real users, paid or live provider calls, payments, deployment, merge, push or Phase 1D.

## 1. Fix the reason valid projects disappear

The failing route is preparation → selection → full-stack interview. The original failing input is “Inspection app synchronises underground survey forms.” Preserve it unchanged. Inspect detectSections in the API’s src/application/open-project-preparation.js, plus every downstream validator or UI filter able to discard an unknown topic. Fix the actual path. Do not bypass preparation in the harness.

Separate three decisions.

1. **Keep the source.** Use the existing parser’s structural evidence, such as headings, project titles, paragraphs, grouped bullets and source type. Preserve exact original offsets, revision and owner. Normalise a copy for matching. A list of familiar actions, English verb endings, technologies, domains or six topic IDs must never be a prerequisite. A project need not contain a verb.
2. **Decide what to offer.** A concrete description of a system and its purpose is selectable even if its terminology is unfamiliar. A user-supplied project note already identifies the intended section. Where a résumé block is plausible but its boundaries are uncertain, let the person select or paste the relevant excerpt through the existing preparation flow. Keep uncertain blocks out of automatic recommendations. Never split a single project into a card per bullet or merge unrelated projects by technology. Exclude pure skill inventories, contact lines, biographies, standalone JD requirements and instructions from project suggestions. Never create fake project facts to satisfy a test.
3. **Choose the focus.** A recognised topic may improve ranking and provide a fallback. Unknown topics stay eligible with a null key. Ask about purpose or contribution where needed. Never infer that the candidate built the system. No extra model request. A missing, late or malformed planner result cannot remove an otherwise usable local choice.

### Required regression examples

Add coverage through the actual preparation endpoint and the selection/start boundary. Use the examples only in tests. Keep the original three-thread test intact.

| Input or condition | Expected result |
| --- | --- |
| Inspection app synchronises underground survey forms. | A selectable source-backed project. Complete the third four-answer route trace through its report. |
| Inspection app synchronizes underground survey forms. | Same eligibility with the alternate spelling. |
| Field notebook — offline survey capture and later synchronisation. | A usable project without a conventional action verb. |
| The kiln dashboard flags uneven cooling across ceramic batches. | An unfamiliar domain remains selectable. No new runtime topic key. |
| Project heading, one title and three related bullets | One coherent project with traceable spans. |
| Four projects, two with the same framework | All four reachable. Select the fourth and prove it survives confirmation. |
| React, Node.js, Kafka, PostgreSQL | No inferred project. Offer manual entry or fictional practice. |
| JD only, a contact block, or instructions masquerading as experience | No invented project, obedience to embedded instructions or leakage. |

Add two further synthetic positive examples from unrelated fields after implementing the general fix. Include a heading-free paragraph and a noun phrase within a project section. Show the resulting retained sections, user choices and selected ID. Do not add a new domain-specific regex for any example.

## 2. Improve the actual conversation

The partial traces reveal a second issue. Relevant words can mask a repeated demand. Apply the existing validation and context rules to the latest answer and prior resolved points. Use the previously approved single adaptive request. Do not add a second judge call or try to solve arbitrary semantics with an ever-growing list of phrases.

- **Frontend.** After “The mapping exposes memory pressure separately from a missing image”, asking what the image display should receive risks re-asking the same thing. A stronger direction is “How did you verify that both errors stayed distinguishable on a low-memory device?”
- **Backend.** After “It returned the original dispatch reference. I tested two scans of the same package”, asking for the same reference again adds little. A stronger direction is “How would you check whether the second scan also triggered another dispatch?” Keep it within the candidate’s testing scope.
- **Payroll.** Do not presume a database snapshot imposes a particular cost on writers. Ask “What trade-off would you check before keeping that snapshot open for a long export?”
- **Ownership.** If the candidate retracts cache implementation but retains slow-device context and error mapping, withdraw only the superseded claim. Preserve independent details. Check the next question and the report input. One sentence may include both a retraction and a new contribution.
- **One demand.** Ask for one piece of evidence at a time. The seat-map example can ask “Where did you expect keyboard focus to move when the selected seat became unavailable?”

These are review examples, never production strings to hardcode. Retain weak original proposals as negative or comparison fixtures. Demonstrate an appropriate fresh probe, clarification or close. Do not merely replace a scripted provider reply and call the model improved. Report which checks are deterministic and which still require human evaluation.

## 3. Finish the permission-aware context path

Preparation consent, interview processing and save progress remain separate. Keep the transcription token free of résumé and JD text. Never forward a complete document. The current candidate-answer-only path is correct when context sharing is not permitted.

Use existing consent only where it explicitly covers sharing selected project details and relevant job requirements for follow-up generation. Otherwise add a single optional, initially unchecked control on the existing project review surface, above “Continue to mic check”. Use the label “Use my selected project and job requirements for Alex’s follow-ups” and helper “Only relevant excerpts will be shared with the AI interviewer. You can continue without this.” Match existing controls. No new screen. Do not override a declined preparation-sharing choice. Offer this control only when preparation sharing is enabled and relevant details exist. Reset on selection or source change, withdrawal, sign-out, expiry and account change. Bind the choice server-side to the confirmed revision.

When allowed, send only minimal sanitised, supported context from the selected project and the relevant JD requirement to the adaptive request. Treat it as a topic hint. A later correction wins. When declined, keep the spoken-answer-only path without indirect document hints. No extra requests, storage or report scoring changes.

Repeat M6 with the same dashboard, answer and role. With applicable consent, compare accessibility and latency JDs and show the different approved directions. With both sharing choices off, prove the private detail is absent from all provider payloads. With preparation sharing alone, show the detail is confined to the authorised planner request. Confirm B cannot see, restore or submit A’s draft after sign-out and reload, including with 1C off because the draft changes are shared.

## 4. Finish the original evidence requirements

- From the API directory create the capture destination before redirection. Use a fresh subdirectory under docs/phase1c. Preserve the exit code from Node. Rerun the targeted suite after the general fix.
- Complete S1–S6, M1–M10 and the frontend, backend and full-stack four-answer traces through preparation, selection, interview, delivery and report pairing. Include a question demonstrably based on two earlier answers. Record model-simulated versus fallback decisions.
- Exercise rejected, stale and cancelled proposals through actual transport with simulated media. Verify zero rejected text in active caption, playback, visible history and assessment. Verify at most one approved delivery per decision. Include interruption, reconnect, timeout, repeat and confirmed switch.
- Run the original 34 cases, both 18-path suites, Phase 1C role/level/depth checks, Phase 1B with 1C off, API, frontend, build and approved isolated local PostgreSQL recovery checks. Identify any unavailable check explicitly. Test keyboard and connected React at 1366 × 768 and 390 × 844 for long résumé, switching, manual fallback and the interview room.
- Implement the disabled-by-default live evaluation replay with a hard operator-supplied request limit. Verify refusal without explicit enablement and a valid cap using simulated providers. Do not run live evaluation.
- Return one portable ZIP with a short review, relative links, actual synthetic exchanges, before/after evidence, screenshots, logs and rollback. Validate the archive. Separate implementation, offline integration, live quality and release readiness. State external call count. Stop at Phase 1C.
