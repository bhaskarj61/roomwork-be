# FS — actual offline route exchange

Provider responses were scripted. These are actual delivered controller/claim/speech-boundary exchanges, not live model intelligence. Four candidate answers; the FE correction leaves three report-eligible answers. `complete: true` in the capture means the test trace completed, not that the controller reached its time limit.

1. **Alex**: What part of your chosen project did you work on?

2. **You**: Inspectors had no signal underground. I implemented local form writes.

3. **Alex**: How did you know the local form write had completed without a signal?

4. **You**: I returned a write result to the UI team. A separate worker uploaded the form later.

5. **Alex**: Suppose the worker fails overnight. What information does the write result still establish?

6. **You**: I should clarify. I did not own uploads or the badge. I only exposed local storage errors.

7. **Alex**: Which local storage errors did your result distinguish?

8. **You**: It distinguished storage exhaustion from invalid forms. I tested both failures before reconnecting.

9. **Alex**: What result distinguished storage exhaustion from an invalid form during that test?

## Actual feedback returned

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
  "demonstrated": "There wasn’t enough evidence to identify a strength yet.",
  "needed": "A further check remains unassessed.",
  "nextQuestion": "What observable result would verify that behavior?",
  "hint": "Describe an observable check."
}
```

## Exact report input after correction/eligibility filtering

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

## Provider inputs by turn

Expected replies are fixture output only. They are not included as expected answers in these requests. Authorized project facts are topic hints, not ownership evidence.

### Turn 1
```json
{
  "role": "fullstack-engineer",
  "level": "senior",
  "remainingSeconds": 240,
  "question": "What part of your chosen project did you work on?",
  "latest": {
    "id": "a1",
    "text": "Inspectors had no signal underground. I implemented local form writes."
  },
  "evidence": [
    {
      "id": "a1",
      "text": "Inspectors had no signal underground. I implemented local form writes."
    }
  ],
  "authorisedProjectFacts": [
    {
      "sourceId": "a9a0d939-4a3b-4922-b6ef-bd847181d7db",
      "text": "Inspection app synchronises underground survey forms.",
      "kind": "topic-hint-not-ownership"
    }
  ],
  "jdPreference": null,
  "correction": false,
  "testingOnly": false,
  "scopes": [
    {
      "sourceId": "a1",
      "object": "local form writes",
      "words": [
        "local",
        "form",
        "writ"
      ],
      "pronoun": false,
      "kind": "implementation",
      "text": "I implemented local form writes"
    }
  ],
  "retracted": [],
  "tasks": [],
  "excluded": [],
  "permittedMoves": [
    "clarify",
    "probe",
    "close"
  ],
  "thread": {
    "candidateWork": [],
    "teamWork": [],
    "uncertainty": "Unmentioned facts remain unknown; hypothetical interviewer conditions are not candidate work."
  }
}
```

### Turn 2
```json
{
  "role": "fullstack-engineer",
  "level": "senior",
  "remainingSeconds": 240,
  "question": "How did you know the local form write had completed without a signal?",
  "latest": {
    "id": "a2",
    "text": "I returned a write result to the UI team. A separate worker uploaded the form later."
  },
  "evidence": [
    {
      "id": "a1",
      "text": "Inspectors had no signal underground. I implemented local form writes."
    },
    {
      "id": "a2",
      "text": "I returned a write result to the UI team. A separate worker uploaded the form later."
    }
  ],
  "authorisedProjectFacts": [
    {
      "sourceId": "a9a0d939-4a3b-4922-b6ef-bd847181d7db",
      "text": "Inspection app synchronises underground survey forms.",
      "kind": "topic-hint-not-ownership"
    }
  ],
  "jdPreference": null,
  "correction": false,
  "testingOnly": false,
  "scopes": [
    {
      "sourceId": "a1",
      "object": "local form writes",
      "words": [
        "local",
        "form",
        "writ"
      ],
      "pronoun": false,
      "kind": "implementation",
      "text": "I implemented local form writes"
    }
  ],
  "retracted": [],
  "tasks": [
    {
      "line": "How did you know the local form write had completed without a signal?",
      "demand": "consequence",
      "subject": "candidate engineering work",
      "constraint": "How did you know the local form write had completed without a signal",
      "sourceIds": [
        "a1"
      ]
    }
  ],
  "excluded": [],
  "permittedMoves": [
    "clarify",
    "probe",
    "close"
  ],
  "thread": {
    "candidateWork": [
      "a1"
    ],
    "teamWork": [],
    "uncertainty": "Unmentioned facts remain unknown; hypothetical interviewer conditions are not candidate work."
  }
}
```

### Turn 3
```json
{
  "role": "fullstack-engineer",
  "level": "senior",
  "remainingSeconds": 240,
  "question": "Suppose the worker fails overnight. What information does the write result still establish?",
  "latest": {
    "id": "a3",
    "text": "I should clarify. I did not own uploads or the badge. I only exposed local storage errors."
  },
  "evidence": [
    {
      "id": "a1",
      "text": "Inspectors had no signal underground. I implemented local form writes."
    },
    {
      "id": "a2",
      "text": "I returned a write result to the UI team. A separate worker uploaded the form later."
    },
    {
      "id": "a3",
      "text": "I should clarify. I did not own uploads or the badge. I only exposed local storage errors."
    }
  ],
  "authorisedProjectFacts": [
    {
      "sourceId": "a9a0d939-4a3b-4922-b6ef-bd847181d7db",
      "text": "Inspection app synchronises underground survey forms.",
      "kind": "topic-hint-not-ownership"
    }
  ],
  "jdPreference": null,
  "correction": false,
  "testingOnly": false,
  "scopes": [
    {
      "sourceId": "a1",
      "object": "local form writes",
      "words": [
        "local",
        "form",
        "writ"
      ],
      "pronoun": false,
      "kind": "implementation",
      "text": "I implemented local form writes"
    }
  ],
  "retracted": [],
  "tasks": [
    {
      "line": "How did you know the local form write had completed without a signal?",
      "demand": "consequence",
      "subject": "candidate engineering work",
      "constraint": "How did you know the local form write had completed without a signal",
      "sourceIds": [
        "a1"
      ]
    },
    {
      "line": "Suppose the worker fails overnight. What information does the write result still establish?",
      "demand": "consequence",
      "subject": "candidate engineering work",
      "constraint": "Suppose the worker fails overnight. What information does the write result still establish",
      "sourceIds": [
        "a1",
        "a2"
      ]
    }
  ],
  "excluded": [],
  "permittedMoves": [
    "clarify",
    "probe",
    "close"
  ],
  "thread": {
    "candidateWork": [
      "a1",
      "a2"
    ],
    "teamWork": [
      "a2"
    ],
    "uncertainty": "Unmentioned facts remain unknown; hypothetical interviewer conditions are not candidate work."
  }
}
```

### Turn 4
```json
{
  "role": "fullstack-engineer",
  "level": "senior",
  "remainingSeconds": 240,
  "question": "Which local storage errors did your result distinguish?",
  "latest": {
    "id": "a4",
    "text": "It distinguished storage exhaustion from invalid forms. I tested both failures before reconnecting."
  },
  "evidence": [
    {
      "id": "a1",
      "text": "Inspectors had no signal underground. I implemented local form writes."
    },
    {
      "id": "a2",
      "text": "I returned a write result to the UI team. A separate worker uploaded the form later."
    },
    {
      "id": "a3",
      "text": "I should clarify. I did not own uploads or the badge. I only exposed local storage errors."
    },
    {
      "id": "a4",
      "text": "It distinguished storage exhaustion from invalid forms. I tested both failures before reconnecting."
    }
  ],
  "authorisedProjectFacts": [
    {
      "sourceId": "a9a0d939-4a3b-4922-b6ef-bd847181d7db",
      "text": "Inspection app synchronises underground survey forms.",
      "kind": "topic-hint-not-ownership"
    }
  ],
  "jdPreference": null,
  "correction": false,
  "testingOnly": false,
  "scopes": [
    {
      "sourceId": "a1",
      "object": "local form writes",
      "words": [
        "local",
        "form",
        "writ"
      ],
      "pronoun": false,
      "kind": "implementation",
      "text": "I implemented local form writes"
    },
    {
      "sourceId": "a4",
      "object": "both failures",
      "words": [
        "both",
        "failur"
      ],
      "pronoun": false,
      "kind": "testing",
      "text": "I tested both failures before reconnecting"
    }
  ],
  "retracted": [],
  "tasks": [
    {
      "line": "How did you know the local form write had completed without a signal?",
      "demand": "consequence",
      "subject": "candidate engineering work",
      "constraint": "How did you know the local form write had completed without a signal",
      "sourceIds": [
        "a1"
      ]
    },
    {
      "line": "Suppose the worker fails overnight. What information does the write result still establish?",
      "demand": "consequence",
      "subject": "candidate engineering work",
      "constraint": "Suppose the worker fails overnight. What information does the write result still establish",
      "sourceIds": [
        "a1",
        "a2"
      ]
    },
    {
      "line": "Which local storage errors did your result distinguish?",
      "demand": "consequence",
      "subject": "candidate engineering work",
      "constraint": "Which local storage errors did your result distinguish",
      "sourceIds": [
        "a2",
        "a3"
      ]
    }
  ],
  "excluded": [],
  "permittedMoves": [
    "clarify",
    "probe",
    "close"
  ],
  "thread": {
    "candidateWork": [
      "a1",
      "a2",
      "a3"
    ],
    "teamWork": [
      "a2"
    ],
    "uncertainty": "Unmentioned facts remain unknown; hypothetical interviewer conditions are not candidate work."
  }
}
```
