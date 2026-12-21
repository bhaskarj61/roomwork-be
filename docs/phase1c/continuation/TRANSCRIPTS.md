# Actual synthetic exchanges

Scripted Responses boundary, actual preparation/session/controller/claim/delivered/report routes. Not live model output.

These are executed application exchanges with scripted provider replies. They are not live model output or proof of model intelligence. Expected sentences are test-only and are not sent in runtime provider inputs.

## S1–S6: answer swaps

| Pair | Candidate A → delivered | Candidate B → delivered | Difference |
| --- | --- | --- | --- |
| S1 | I reorder rows on every price update. → Suppose price updates move a row. How would you preserve the selected instrument? | I freeze sorting while a row has keyboard focus. → What tells keyboard users that the frozen sorting order no longer reflects current prices? | Moving instrument selection versus signalling a deliberately stale order. |
| S2 | I implemented selection when a seat changes availability. → Suppose a selected seat becomes unavailable. What should the customer see? | I only tested keyboard navigation. Another team implemented selection. → Where did you expect keyboard focus to move when the selected seat became unavailable? | Selection behavior versus reproducible keyboard focus testing. |
| S3 | Each page reads current employee records. → Suppose employee records change during export. What would a later page contain? | Every page reads the same database snapshot. → What trade-off would you check before keeping that database snapshot open for a long export? | Changes during export versus snapshot lifetime/cost. |
| S4 | We reject a whole file on the first invalid row. → What cost does rejecting the whole file impose when one invalid row is corrected? | We accept valid rows and send the rest to a review queue. → How would you reconcile reviewed rows with the valid rows already accepted? | Full retry cost versus accepted/reviewed reconciliation. |
| S5 | The last device to reconnect overwrites the form. → Suppose a device overwrites another form. How would the inspector discover lost edits? | The API rejects stale revisions and returns both copies. → How would the screen preserve both copies when the API rejects a stale revision? | Lost edits versus conflict UI retaining both copies. |
| S6 | I showed the changed class before the server replied. → Suppose the server rejects the changed class. What does the student see? | I waited for confirmation before changing the timetable. → What does the student see while the timetable waits for confirmation? | Rejection after optimistic display versus pending confirmation. |

## FE four-answer thread

**Alex** — What part of your chosen project did you work on?

**You** — I implemented image caching on slow devices.

**Alex** — What did image caching change for someone using a slow device?

**You** — I should clarify. Another team designed the cache. I only built the error mapping.

**Alex** — Which error information did your mapping expose to the image display?

**You** — The mapping exposes memory pressure separately from a missing image.

**Alex** — How did you verify that memory pressure stayed distinguishable from a missing image on a slow device?

**You** — I reproduced memory pressure with a constrained emulator and checked the exposed error.

**Alex** — What observable result proved the memory pressure mapping worked on that device?

### Resulting projected feedback (scripted report provider)

```json
{
  "role": "frontend-engineer",
  "level": "senior",
  "notAssessed": [
    "Coding",
    "System design",
    "Leadership"
  ],
  "empty": false,
  "inputId": "a4",
  "quote": "I reproduced memory pressure with a constrained emulator and checked the exposed error.",
  "topic": "your engineering decision",
  "demonstrated": "There wasn\u2019t enough evidence to identify a strength yet.",
  "needed": "A further check remains unassessed.",
  "nextQuestion": "What observable result would verify that behavior?",
  "hint": "Describe an observable check."
}
```

### Actual eligible paired report input

```json
[
  {
    "id": "q:a2",
    "speaker": "Alex",
    "text": "What did image caching change for someone using a slow device?"
  },
  {
    "id": "a2",
    "speaker": "You",
    "text": "I should clarify. Another team designed the cache. I only built the error mapping."
  },
  {
    "id": "q:a3",
    "speaker": "Alex",
    "text": "Which error information did your mapping expose to the image display?"
  },
  {
    "id": "a3",
    "speaker": "You",
    "text": "The mapping exposes memory pressure separately from a missing image."
  },
  {
    "id": "q:a4",
    "speaker": "Alex",
    "text": "How did you verify that memory pressure stayed distinguishable from a missing image on a slow device?"
  },
  {
    "id": "a4",
    "speaker": "You",
    "text": "I reproduced memory pressure with a constrained emulator and checked the exposed error."
  }
]
```

## BE four-answer thread

**Alex** — What part of your chosen project did you work on?

**You** — Our warehouse uses a Luma pass before dispatch.

**Alex** — What does the Luma pass mean in this warehouse?

**You** — Luma is a manual scan. I built a test harness, not the dispatch feature.

**Alex** — How did your test harness reproduce the manual scan?

**You** — I also owned error mapping for duplicate manual scans.

**Alex** — What did your error mapping return for a duplicate manual scan?

**You** — It returned the original dispatch reference; I tested two scans of the same package.

**Alex** — Suppose two scans arrive. How would you check whether another dispatch was triggered?

### Resulting projected feedback (scripted report provider)

```json
{
  "role": "backend-engineer",
  "level": "senior",
  "notAssessed": [
    "Coding",
    "System design",
    "Leadership"
  ],
  "empty": false,
  "inputId": "a4",
  "quote": "It returned the original dispatch reference; I tested two scans of the same package.",
  "topic": "your engineering decision",
  "demonstrated": "There wasn\u2019t enough evidence to identify a strength yet.",
  "needed": "A further check remains unassessed.",
  "nextQuestion": "What observable result would verify that behavior?",
  "hint": "Describe an observable check."
}
```

### Actual eligible paired report input

```json
[
  {
    "id": "q:a1",
    "speaker": "Alex",
    "text": "What part of your chosen project did you work on?"
  },
  {
    "id": "a1",
    "speaker": "You",
    "text": "Our warehouse uses a Luma pass before dispatch."
  },
  {
    "id": "q:a2",
    "speaker": "Alex",
    "text": "What does the Luma pass mean in this warehouse?"
  },
  {
    "id": "a2",
    "speaker": "You",
    "text": "Luma is a manual scan. I built a test harness, not the dispatch feature."
  },
  {
    "id": "q:a3",
    "speaker": "Alex",
    "text": "How did your test harness reproduce the manual scan?"
  },
  {
    "id": "a3",
    "speaker": "You",
    "text": "I also owned error mapping for duplicate manual scans."
  },
  {
    "id": "q:a4",
    "speaker": "Alex",
    "text": "What did your error mapping return for a duplicate manual scan?"
  },
  {
    "id": "a4",
    "speaker": "You",
    "text": "It returned the original dispatch reference; I tested two scans of the same package."
  }
]
```

## FS four-answer thread

**Alex** — What part of your chosen project did you work on?

**You** — Inspectors had no signal underground. I implemented local form writes.

**Alex** — How did you know the local form write had completed without a signal?

**You** — I returned a write result to the UI team. A separate worker uploaded the form later.

**Alex** — Suppose the worker fails overnight. What information does the write result still establish?

**You** — I should clarify. I did not own uploads or the badge. I only exposed local storage errors.

**Alex** — Which local storage errors did your result distinguish?

**You** — It distinguished storage exhaustion from invalid forms. I tested both failures before reconnecting.

**Alex** — What result distinguished storage exhaustion from an invalid form during that test?

### Resulting projected feedback (scripted report provider)

```json
{
  "role": "fullstack-engineer",
  "level": "senior",
  "notAssessed": [
    "Coding",
    "System design",
    "Leadership"
  ],
  "empty": false,
  "inputId": "a4",
  "quote": "It distinguished storage exhaustion from invalid forms. I tested both failures before reconnecting.",
  "topic": "your engineering decision",
  "demonstrated": "There wasn\u2019t enough evidence to identify a strength yet.",
  "needed": "A further check remains unassessed.",
  "nextQuestion": "What observable result would verify that behavior?",
  "hint": "Describe an observable check."
}
```

### Actual eligible paired report input

```json
[
  {
    "id": "q:a1",
    "speaker": "Alex",
    "text": "What part of your chosen project did you work on?"
  },
  {
    "id": "a1",
    "speaker": "You",
    "text": "Inspectors had no signal underground. I implemented local form writes."
  },
  {
    "id": "q:a2",
    "speaker": "Alex",
    "text": "How did you know the local form write had completed without a signal?"
  },
  {
    "id": "a2",
    "speaker": "You",
    "text": "I returned a write result to the UI team. A separate worker uploaded the form later."
  },
  {
    "id": "q:a3",
    "speaker": "Alex",
    "text": "Suppose the worker fails overnight. What information does the write result still establish?"
  },
  {
    "id": "a3",
    "speaker": "You",
    "text": "I should clarify. I did not own uploads or the badge. I only exposed local storage errors."
  },
  {
    "id": "q:a4",
    "speaker": "Alex",
    "text": "Which local storage errors did your result distinguish?"
  },
  {
    "id": "a4",
    "speaker": "You",
    "text": "It distinguished storage exhaustion from invalid forms. I tested both failures before reconnecting."
  }
]
```

## M1

**Alex** — What part of your chosen project did you work on?

**You** — That was the previous version. Ours runs entirely on device. I only implemented keyboard navigation.

**Alex** — How did keyboard navigation behave when no local result was selected?


## M3

**Alex** — What part of your chosen project did you work on?

**You** — I skip optional widgets and block missing required steps. I tested this on an old client.

**Alex** — Suppose the required widget recovers after submission was blocked. What should the customer see?


## M5

**Alex** — What part of your chosen project did you work on?

**You** — We kept it local.

**Alex** — What does local mean in this part of the record system?


## M8

**Alex** — What part of your chosen project did you work on?

**You** — This was coursework. I only tested puzzle input.

**Alex** — What did your test establish about puzzle input?


## M9-maps

**Alex** — What part of your chosen project did you work on?

**You** — I implemented offline map updates in React Native.

**Alex** — Suppose a map update stops offline. What does the traveller see?


## M9-worker

**Alex** — What part of your chosen project did you work on?

**You** — I checked Kafka consumer rebalancing during deployment.

**Alex** — What did your check reveal while Kafka consumers were rebalancing?


## M9-editor

**Alex** — What part of your chosen project did you work on?

**You** — I handled concurrent cursor updates in the shared editor.

**Alex** — Suppose concurrent authors edit the same location. What does your cursor update represent?


## M9-new

**Alex** — What part of your chosen project did you work on?

**You** — I tested rainfall readings that arrived after the daily ledger closed.

**Alex** — What did your test establish about rainfall readings arriving after ledger closure?


## M10

**Alex** — What part of your chosen project did you work on?

**You** — The inspectors used slow devices. I implemented the viewer.

**Alex** — What did you change for inspectors using slow devices?

**You** — I cached images to avoid decoding them again.

**Alex** — How did you decide which cached images to retain?

**You** — I observed memory pressure in the image cache.

**Alex** — How would you check the image cache on the slow devices you described?


## Permission-aware dashboard comparison

Same dashboard and answer; the only variation is permission/JD emphasis.

- Preparation sharing: False; follow-up sharing: False; JD: keyboard access; delivered: **What did you check after your dashboard update?**

- Preparation sharing: True; follow-up sharing: False; JD: keyboard access; delivered: **What did you check after your dashboard update?**

- Preparation sharing: True; follow-up sharing: True; JD: keyboard access; delivered: **How would you verify keyboard access during a dashboard update?**

- Preparation sharing: True; follow-up sharing: True; JD: rendering latency; delivered: **How would you check rendering latency during a dashboard update?**
