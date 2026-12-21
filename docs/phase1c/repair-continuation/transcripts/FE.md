# FE — actual offline route exchange

Provider responses were scripted. These are actual delivered controller/claim/speech-boundary exchanges, not live model intelligence. Four candidate answers; the FE correction leaves three report-eligible answers. `complete: true` in the capture means the test trace completed, not that the controller reached its time limit.

1. **Alex**: What part of your chosen project did you work on?

2. **You**: I implemented image caching on slow devices.

3. **Alex**: What did image caching change for someone using a slow device?

4. **You**: I should clarify. Another team designed the cache. I only built the error mapping.

5. **Alex**: Which error information did your mapping expose?

6. **You**: The mapping exposes memory pressure separately from a missing image.

7. **Alex**: How did you verify that memory pressure stayed distinguishable from a missing image on a slow device?

8. **You**: I reproduced memory pressure with a constrained emulator and checked the exposed error.

9. **Alex**: What observable result proved the memory pressure mapping worked on that device?

## Actual feedback returned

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
    "text": "Which error information did your mapping expose?"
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

## Provider inputs by turn

Expected replies are fixture output only. They are not included as expected answers in these requests. Authorized project facts are topic hints, not ownership evidence.

### Turn 1
```json
{
  "role": "frontend-engineer",
  "level": "senior",
  "remainingSeconds": 240,
  "question": "What part of your chosen project did you work on?",
  "latest": {
    "id": "a1",
    "text": "I implemented image caching on slow devices."
  },
  "evidence": [
    {
      "id": "a1",
      "text": "I implemented image caching on slow devices."
    }
  ],
  "authorisedProjectFacts": [
    {
      "sourceId": "288b4e1e-4cda-4e3c-84fe-15baeec811bb",
      "text": "A local library app shows shelf maps on older devices.",
      "kind": "topic-hint-not-ownership"
    }
  ],
  "jdPreference": null,
  "correction": false,
  "testingOnly": false,
  "scopes": [
    {
      "sourceId": "a1",
      "object": "image caching",
      "words": [
        "imag",
        "cach"
      ],
      "pronoun": false,
      "kind": "implementation",
      "text": "I implemented image caching on slow devices"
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
  "role": "frontend-engineer",
  "level": "senior",
  "remainingSeconds": 240,
  "question": "What did image caching change for someone using a slow device?",
  "latest": {
    "id": "a2",
    "text": "I should clarify. Another team designed the cache. I only built the error mapping."
  },
  "evidence": [
    {
      "id": "a1",
      "text": "on slow devices"
    },
    {
      "id": "a2",
      "text": "I should clarify. Another team designed the cache. I only built the error mapping."
    }
  ],
  "authorisedProjectFacts": [
    {
      "sourceId": "288b4e1e-4cda-4e3c-84fe-15baeec811bb",
      "text": "A local library app shows shelf maps on older devices.",
      "kind": "topic-hint-not-ownership"
    }
  ],
  "jdPreference": null,
  "correction": true,
  "testingOnly": false,
  "scopes": [
    {
      "sourceId": "a2",
      "object": "cache",
      "words": [
        "cach"
      ],
      "pronoun": false,
      "kind": "notImplementation",
      "text": "Another team designed the cache"
    },
    {
      "sourceId": "a2",
      "object": "error mapping",
      "words": [
        "error",
        "mapp"
      ],
      "pronoun": false,
      "kind": "implementation",
      "text": "I only built the error mapping"
    }
  ],
  "retracted": [
    {
      "id": "a1",
      "text": "image caching"
    }
  ],
  "tasks": [
    {
      "line": "What did image caching change for someone using a slow device?",
      "demand": "consequence",
      "subject": "candidate engineering work",
      "constraint": "What did image caching change for someone using a slow device",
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
  "role": "frontend-engineer",
  "level": "senior",
  "remainingSeconds": 240,
  "question": "Which error information did your mapping expose?",
  "latest": {
    "id": "a3",
    "text": "The mapping exposes memory pressure separately from a missing image."
  },
  "evidence": [
    {
      "id": "a1",
      "text": "on slow devices"
    },
    {
      "id": "a2",
      "text": "I should clarify. Another team designed the cache. I only built the error mapping."
    },
    {
      "id": "a3",
      "text": "The mapping exposes memory pressure separately from a missing image."
    }
  ],
  "authorisedProjectFacts": [
    {
      "sourceId": "288b4e1e-4cda-4e3c-84fe-15baeec811bb",
      "text": "A local library app shows shelf maps on older devices.",
      "kind": "topic-hint-not-ownership"
    }
  ],
  "jdPreference": null,
  "correction": false,
  "testingOnly": false,
  "scopes": [
    {
      "sourceId": "a2",
      "object": "cache",
      "words": [
        "cach"
      ],
      "pronoun": false,
      "kind": "notImplementation",
      "text": "Another team designed the cache"
    },
    {
      "sourceId": "a2",
      "object": "error mapping",
      "words": [
        "error",
        "mapp"
      ],
      "pronoun": false,
      "kind": "implementation",
      "text": "I only built the error mapping"
    }
  ],
  "retracted": [
    {
      "id": "a1",
      "text": "image caching"
    }
  ],
  "tasks": [
    {
      "line": "What did image caching change for someone using a slow device?",
      "demand": "consequence",
      "subject": "candidate engineering work",
      "constraint": "What did image caching change for someone using a slow device",
      "sourceIds": [
        "a1"
      ]
    },
    {
      "line": "Which error information did your mapping expose?",
      "demand": "consequence",
      "subject": "candidate engineering work",
      "constraint": "Which error information did your mapping expose",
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
  "role": "frontend-engineer",
  "level": "senior",
  "remainingSeconds": 240,
  "question": "How did you verify that memory pressure stayed distinguishable from a missing image on a slow device?",
  "latest": {
    "id": "a4",
    "text": "I reproduced memory pressure with a constrained emulator and checked the exposed error."
  },
  "evidence": [
    {
      "id": "a1",
      "text": "on slow devices"
    },
    {
      "id": "a2",
      "text": "I should clarify. Another team designed the cache. I only built the error mapping."
    },
    {
      "id": "a3",
      "text": "The mapping exposes memory pressure separately from a missing image."
    },
    {
      "id": "a4",
      "text": "I reproduced memory pressure with a constrained emulator and checked the exposed error."
    }
  ],
  "authorisedProjectFacts": [
    {
      "sourceId": "288b4e1e-4cda-4e3c-84fe-15baeec811bb",
      "text": "A local library app shows shelf maps on older devices.",
      "kind": "topic-hint-not-ownership"
    }
  ],
  "jdPreference": null,
  "correction": false,
  "testingOnly": false,
  "scopes": [
    {
      "sourceId": "a2",
      "object": "cache",
      "words": [
        "cach"
      ],
      "pronoun": false,
      "kind": "notImplementation",
      "text": "Another team designed the cache"
    },
    {
      "sourceId": "a2",
      "object": "error mapping",
      "words": [
        "error",
        "mapp"
      ],
      "pronoun": false,
      "kind": "implementation",
      "text": "I only built the error mapping"
    },
    {
      "sourceId": "a4",
      "object": "exposed error",
      "words": [
        "expos",
        "error"
      ],
      "pronoun": false,
      "kind": "testing",
      "text": "I checked the exposed error"
    }
  ],
  "retracted": [
    {
      "id": "a1",
      "text": "image caching"
    }
  ],
  "tasks": [
    {
      "line": "What did image caching change for someone using a slow device?",
      "demand": "consequence",
      "subject": "candidate engineering work",
      "constraint": "What did image caching change for someone using a slow device",
      "sourceIds": [
        "a1"
      ]
    },
    {
      "line": "Which error information did your mapping expose?",
      "demand": "consequence",
      "subject": "candidate engineering work",
      "constraint": "Which error information did your mapping expose",
      "sourceIds": [
        "a2"
      ]
    },
    {
      "line": "How did you verify that memory pressure stayed distinguishable from a missing image on a slow device?",
      "demand": "verification",
      "subject": "candidate engineering work",
      "constraint": "How did you verify that memory pressure stayed distinguishable from a missing image on a s",
      "sourceIds": [
        "a1",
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
      "a2"
    ],
    "teamWork": [
      "a2"
    ],
    "uncertainty": "Unmentioned facts remain unknown; hypothetical interviewer conditions are not candidate work."
  }
}
```
