# Mumbai smoke test · 18 December 2026

The deployed API accepted the page 7 simulation in ap-south-1. All evidence below comes from one run. Its random read ID is replaced by the same label throughout. Weather and power are simulated. The deployed reference scheduler produced these results before teammate modules were available.

## HTTP replay

```text
201 CREATE     v1 PROPOSED
Run rp-REDACTED
200 APPROVE    v2 APPROVED
409 POWER_OFF  v2 APPROVED
200 PROGRESS   v3 APPROVED
200 POWER_OFF  v4 PAUSED
200 POWER_OFF  v4 PAUSED
200 GET        v4 PAUSED
409 ACK        v4 PAUSED
200 POWER_ON   v5 PROPOSED
Projected A+C+D = 8 points, first come A+B = 4 points
200 APPROVE    v6 APPROVED
200 ACK        v7 APPROVED
200 PROGRESS   v8 APPROVED
200 PROGRESS   v9 CLOSED
200 GET        v9 CLOSED
PASS
```

A second request from version 1 lost the race with approval. A repeated POWER_OFF returned the same v4 state. Refresh recovered PAUSED and the obsolete ACK returned 409. The revised proposal kept 45 minutes of A, proposed C at 21:30 and D at 22:00, and deferred B. C and D both finished in the simulation.

## DynamoDB consistent read

```json
{
  "revision": {
    "N": "9"
  },
  "run_id": {
    "S": "rp-REDACTED"
  },
  "status": {
    "S": "CLOSED"
  },
  "version": {
    "N": "9"
  }
}
```

## CloudWatch events

These are Lambda handler timings in milliseconds, including initialisation inside the handler. They exclude transport time. This single replay is a functional check.

```jsonl
{"run_id":"rp-REDACTED","event_type":"CREATE","version":1,"status_code":201,"outcome":"created","duration_ms":3363.88}
{"run_id":"rp-REDACTED","event_type":"APPROVE","version":2,"status_code":200,"outcome":"accepted","duration_ms":26.93}
{"run_id":"rp-REDACTED","event_type":"POWER_OFF","version":2,"status_code":409,"outcome":"version_conflict","duration_ms":4.11}
{"run_id":"rp-REDACTED","event_type":"PROGRESS","version":3,"status_code":200,"outcome":"accepted","duration_ms":15.45}
{"run_id":"rp-REDACTED","event_type":"POWER_OFF","version":4,"status_code":200,"outcome":"accepted","duration_ms":16.76}
{"run_id":"rp-REDACTED","event_type":"POWER_OFF","version":4,"status_code":200,"outcome":"replay","duration_ms":4.27}
{"run_id":"rp-REDACTED","event_type":"READ","version":4,"status_code":200,"outcome":"read","duration_ms":4}
{"run_id":"rp-REDACTED","event_type":"ACK","version":4,"status_code":409,"outcome":"version_conflict","duration_ms":3.82}
{"run_id":"rp-REDACTED","event_type":"POWER_ON","version":5,"status_code":200,"outcome":"accepted","duration_ms":25.21}
{"run_id":"rp-REDACTED","event_type":"APPROVE","version":6,"status_code":200,"outcome":"accepted","duration_ms":21.19}
{"run_id":"rp-REDACTED","event_type":"ACK","version":7,"status_code":200,"outcome":"accepted","duration_ms":12.28}
{"run_id":"rp-REDACTED","event_type":"PROGRESS","version":8,"status_code":200,"outcome":"accepted","duration_ms":11.88}
{"run_id":"rp-REDACTED","event_type":"PROGRESS","version":9,"status_code":200,"outcome":"accepted","duration_ms":9.05}
{"run_id":"rp-REDACTED","event_type":"READ","version":9,"status_code":200,"outcome":"read","duration_ms":3.91}
```

## Recording cue for M2 · 1:35 to 2:00

“Here’s the run ID from our API. CloudWatch shows the power cut saved at version four. When we repeat it, the version stays at four. This old confirmation gets a conflict. Now the same ID in DynamoDB shows version nine, closed, with A, C and D complete.”

For the recording, run a new replay. Filter the Lambda log group by the run ID, then query the table by that ID. Crop the console header, account details, tokens and unrelated runs. Show a matching suffix only.
