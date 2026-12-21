# BE — actual offline route exchange

Provider responses were scripted. These are actual delivered controller/claim/speech-boundary exchanges, not live model intelligence. Four candidate answers; the FE correction leaves three report-eligible answers. `complete: true` in the capture means the test trace completed, not that the controller reached its time limit.

1. **Alex**: What part of your chosen project did you work on?

2. **You**: Our warehouse uses a Luma pass before dispatch.

3. **Alex**: What does the Luma pass mean in this warehouse?

4. **You**: Luma is a manual scan. I built a test harness, not the dispatch feature.

5. **Alex**: How did your test harness reproduce the manual scan?

6. **You**: I also owned error mapping for duplicate manual scans.

7. **Alex**: What did your error mapping return for a duplicate manual scan?

8. **You**: It returned the original dispatch reference; I tested two scans of the same package.

9. **Alex**: Suppose two scans arrive. How would you check whether another dispatch was triggered?

## Actual feedback returned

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

## Provider inputs by turn

Expected replies are fixture output only. They are not included as expected answers in these requests. Authorized project facts are topic hints, not ownership evidence.

### Turn 1
```json
{
  "role": "backend-engineer",
  "level": "senior",
  "remainingSeconds": 240,
  "question": "What part of your chosen project did you work on?",
  "latest": {
    "id": "a1",
    "text": "Our warehouse uses a Luma pass before dispatch."
  },
  "evidence": [
    {
      "id": "a1",
      "text": "Our warehouse uses a Luma pass before dispatch."
    }
  ],
  "authorisedProjectFacts": [
    {
      "sourceId": "da1817a5-d4c8-4a37-bae1-1b5e467a1af8",
      "text": "Warehouse dispatch service uses a Luma pass.",
      "kind": "topic-hint-not-ownership"
    }
  ],
  "jdPreference": null,
  "correction": false,
  "testingOnly": false,
  "scopes": [],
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
  "role": "backend-engineer",
  "level": "senior",
  "remainingSeconds": 240,
  "question": "What does the Luma pass mean in this warehouse?",
  "latest": {
    "id": "a2",
    "text": "Luma is a manual scan. I built a test harness, not the dispatch feature."
  },
  "evidence": [
    {
      "id": "a1",
      "text": "Our warehouse uses a Luma pass before dispatch."
    },
    {
      "id": "a2",
      "text": "Luma is a manual scan. I built a test harness, not the dispatch feature."
    }
  ],
  "authorisedProjectFacts": [
    {
      "sourceId": "da1817a5-d4c8-4a37-bae1-1b5e467a1af8",
      "text": "Warehouse dispatch service uses a Luma pass.",
      "kind": "topic-hint-not-ownership"
    }
  ],
  "jdPreference": null,
  "correction": false,
  "testingOnly": true,
  "scopes": [
    {
      "sourceId": "a2",
      "object": "dispatch feature",
      "words": [
        "dispatch",
        "featur"
      ],
      "pronoun": false,
      "kind": "notImplementation",
      "text": "I built a test harness, not the dispatch feature"
    },
    {
      "sourceId": "a2",
      "object": "test harness",
      "words": [
        "test",
        "harnes"
      ],
      "pronoun": false,
      "kind": "implementation",
      "text": "I built a test harness, not the dispatch feature"
    }
  ],
  "retracted": [],
  "tasks": [
    {
      "line": "What does the Luma pass mean in this warehouse?",
      "demand": "mechanism",
      "subject": "candidate engineering work",
      "constraint": "What does the Luma pass mean in this warehouse",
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
    "candidateWork": [],
    "teamWork": [],
    "uncertainty": "Unmentioned facts remain unknown; hypothetical interviewer conditions are not candidate work."
  }
}
```

### Turn 3
```json
{
  "role": "backend-engineer",
  "level": "senior",
  "remainingSeconds": 240,
  "question": "How did your test harness reproduce the manual scan?",
  "latest": {
    "id": "a3",
    "text": "I also owned error mapping for duplicate manual scans."
  },
  "evidence": [
    {
      "id": "a1",
      "text": "Our warehouse uses a Luma pass before dispatch."
    },
    {
      "id": "a2",
      "text": "Luma is a manual scan. I built a test harness, not the dispatch feature."
    },
    {
      "id": "a3",
      "text": "I also owned error mapping for duplicate manual scans."
    }
  ],
  "authorisedProjectFacts": [
    {
      "sourceId": "da1817a5-d4c8-4a37-bae1-1b5e467a1af8",
      "text": "Warehouse dispatch service uses a Luma pass.",
      "kind": "topic-hint-not-ownership"
    }
  ],
  "jdPreference": null,
  "correction": false,
  "testingOnly": false,
  "scopes": [
    {
      "sourceId": "a2",
      "object": "dispatch feature",
      "words": [
        "dispatch",
        "featur"
      ],
      "pronoun": false,
      "kind": "notImplementation",
      "text": "I built a test harness, not the dispatch feature"
    },
    {
      "sourceId": "a2",
      "object": "test harness",
      "words": [
        "test",
        "harnes"
      ],
      "pronoun": false,
      "kind": "implementation",
      "text": "I built a test harness, not the dispatch feature"
    },
    {
      "sourceId": "a3",
      "object": "error mapping",
      "words": [
        "error",
        "mapp"
      ],
      "pronoun": false,
      "kind": "implementation",
      "text": "I also owned error mapping for duplicate manual scans"
    }
  ],
  "retracted": [],
  "tasks": [
    {
      "line": "What does the Luma pass mean in this warehouse?",
      "demand": "mechanism",
      "subject": "candidate engineering work",
      "constraint": "What does the Luma pass mean in this warehouse",
      "sourceIds": [
        "a1"
      ]
    },
    {
      "line": "How did your test harness reproduce the manual scan?",
      "demand": "verification",
      "subject": "candidate engineering work",
      "constraint": "How did your test harness reproduce the manual scan",
      "sourceIds": [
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
      "a2"
    ],
    "teamWork": [],
    "uncertainty": "Unmentioned facts remain unknown; hypothetical interviewer conditions are not candidate work."
  }
}
```

### Turn 4
```json
{
  "role": "backend-engineer",
  "level": "senior",
  "remainingSeconds": 240,
  "question": "What did your error mapping return for a duplicate manual scan?",
  "latest": {
    "id": "a4",
    "text": "It returned the original dispatch reference; I tested two scans of the same package."
  },
  "evidence": [
    {
      "id": "a1",
      "text": "Our warehouse uses a Luma pass before dispatch."
    },
    {
      "id": "a2",
      "text": "Luma is a manual scan. I built a test harness, not the dispatch feature."
    },
    {
      "id": "a3",
      "text": "I also owned error mapping for duplicate manual scans."
    },
    {
      "id": "a4",
      "text": "It returned the original dispatch reference; I tested two scans of the same package."
    }
  ],
  "authorisedProjectFacts": [
    {
      "sourceId": "da1817a5-d4c8-4a37-bae1-1b5e467a1af8",
      "text": "Warehouse dispatch service uses a Luma pass.",
      "kind": "topic-hint-not-ownership"
    }
  ],
  "jdPreference": null,
  "correction": false,
  "testingOnly": false,
  "scopes": [
    {
      "sourceId": "a2",
      "object": "dispatch feature",
      "words": [
        "dispatch",
        "featur"
      ],
      "pronoun": false,
      "kind": "notImplementation",
      "text": "I built a test harness, not the dispatch feature"
    },
    {
      "sourceId": "a2",
      "object": "test harness",
      "words": [
        "test",
        "harnes"
      ],
      "pronoun": false,
      "kind": "implementation",
      "text": "I built a test harness, not the dispatch feature"
    },
    {
      "sourceId": "a3",
      "object": "error mapping",
      "words": [
        "error",
        "mapp"
      ],
      "pronoun": false,
      "kind": "implementation",
      "text": "I also owned error mapping for duplicate manual scans"
    },
    {
      "sourceId": "a4",
      "object": "two scans of the same package",
      "words": [
        "two",
        "scan",
        "sam",
        "packag"
      ],
      "pronoun": false,
      "kind": "testing",
      "text": "I tested two scans of the same package"
    }
  ],
  "retracted": [],
  "tasks": [
    {
      "line": "What does the Luma pass mean in this warehouse?",
      "demand": "mechanism",
      "subject": "candidate engineering work",
      "constraint": "What does the Luma pass mean in this warehouse",
      "sourceIds": [
        "a1"
      ]
    },
    {
      "line": "How did your test harness reproduce the manual scan?",
      "demand": "verification",
      "subject": "candidate engineering work",
      "constraint": "How did your test harness reproduce the manual scan",
      "sourceIds": [
        "a2"
      ]
    },
    {
      "line": "What did your error mapping return for a duplicate manual scan?",
      "demand": "consequence",
      "subject": "candidate engineering work",
      "constraint": "What did your error mapping return for a duplicate manual scan",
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
      "a2",
      "a3"
    ],
    "teamWork": [],
    "uncertainty": "Unmentioned facts remain unknown; hypothetical interviewer conditions are not candidate work."
  }
}
```
