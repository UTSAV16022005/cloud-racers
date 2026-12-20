# Raat Paani API v1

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
- replay.json contains all nine full responses for the browser demo. messages maps a field ID to English and Hindi text under en and hi. The UI presents turn instructions only after approval.
- For a live forecast, send weather_mode LIVE, location Bengaluru and a start timestamp with UTC offset inside the forecast window. The four-field example always uses DEMO.
