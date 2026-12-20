# Raat Paani API

## Interactive dashboard

The live dashboard and local server use these routes. All updates use the same event format and version checks as the team API below. Use the sample requests in [session_smoke.py](../scripts/session_smoke.py) for an end-to-end example without printing private keys.

| Route | Access and behaviour |
| --- | --- |
| POST /sessions | Send scenario.json with the fixed start, 180-minute window, DEMO mode, and fields A through D. Change need_min, due_min, priority or misses. A 201 response returns the proposed state with keys for operator, A, B, C and D exactly once. |
| GET /sessions/{id} | Supply the operator or field key as a Bearer token. A field key returns that field's message, acknowledgement, work and eligible approved slot only. |
| POST /sessions/{id}/events | Operator can approve, record progress and simulate power events. Field keys can only ACK their own turn. A stale version returns 409 and the role-specific current state. |
| GET /sessions/{id}/options | Operator only during a pause. Returns inclusive restart ranges with ordered remaining fields, total score and completion count for both strategies. This request never changes the saved plan. |

Sessions have separate randomly generated credentials. Links identify a role, not a verified person. Requests are fictional and must start at zero progress. Use 5–180 minutes per field, a deadline at least as large as its duration and at most 180, priority 1–3 and misses 0–10. PROGRESS advances the simulated clock exactly as far as the additional confirmed work. ACK and POWER_OFF use the current clock. The server refuses access after 24 hours. An old invitation remains useful across revisions but a confirmation from an old version fails. Open the link again to see the latest state.

## Team API v1

Use one fictional scenario per run. All offsets are integer minutes from the ISO start, including outages. Deadlines are inclusive. The simulation never controls a pump.

| Request | Result |
| --- | --- |
| POST /runs with scenario.json | 201, PROPOSED v1. Send Authorization with a Bearer token. |
| GET /runs/{id} | 200, full saved state, or 404. Treat the random run ID as a private read link. |
| POST /runs/{id}/events with one object from events.json | 200, full saved state. Send the same authorization as create. |

Use Content-Type application/json. Invalid inputs return 422, malformed JSON 400. Keep event_id and the complete body stable on transport retries. Repeating an accepted event returns the latest state. On 409, replace local state with response.current, review it and make a fresh decision. Never retry a stale ACK automatically. Create is a new run each time.

- APPROVE accepts the proposal at its simulated start. ACK needs an approved, unexpired field_id and only records receipt.
- PROGRESS needs field_id and cumulative done_min during its approved slot. The end minute counts. Confirm early work before declaring a cut.
- POWER_OFF retires pending slots and ACKs. Show “Awaiting restoration”. POWER_ON replans from at_min. Approve the revision before acknowledging C.
- slots contains confirmed history followed by planned turns. history_count marks the split. outages contains minute intervals with null for an open end. review lists elapsed turns with unconfirmed time. fields[].done_min is authoritative.
- metrics.optimised and metrics.baseline count projected completions and agreed priority points including already finished fields. metrics.confirmed counts actual completions. The comparison shares the same confirmed history.
- The replay starts at 20:00 IST. Expect normal at v1, paused at v4, restored at v5, ACK at v7 and CLOSED at v9. Use normal.json, paused.json and restored.json for offline development.
- replay.json contains all nine full responses for regression tests of the original scenario. messages maps a field ID to English and Hindi text under en and hi. The UI presents turn instructions only after approval.
- For a live forecast, send weather_mode LIVE, location Bengaluru and a start timestamp with UTC offset inside the forecast window. The four-field example always uses DEMO.
