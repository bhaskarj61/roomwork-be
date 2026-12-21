# Usage and latency

External paid AI calls: **0**. Responses, Realtime token, report, speech and authentication boundaries used synthetic doubles. Normal service status checks were loopback read-only. No normal user interview was started.

Twelve local injected request-to-approval samples: median 2.27 ms; minimum 1.03 ms; maximum 13.44 ms. These exclude network, real model generation, real microphone and audio playback. No real voice latency or cost improvement is established. Raw measurements: `offline-traces.json` → `latency`.

Planner: exactly zero per permission-off branch and one per permission-on preparation. Selection and mic backout do not add planner calls. Future per-turn follow-up uses the existing adapter/request limits. No model, price or paid call policy changed. Whole-envelope withdrawal tests inspect question, task constraints, exclusions, project and JD fields, not just top-level consent fields.
