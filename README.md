# cloud-racers

## Raat Paani · Member 2 backend

One simulated pump serves four fields between 20:00 and 23:00 IST. A 45-minute interruption leaves 90 minutes. The revised plan completes A, C and D for 8 priority points, compared with A and B for 4 points in arrival order. These are demo weights. The prototype has no hardware control or agricultural recommendations.

### Run the demo locally

From the repository root with Python 3.11 or newer, run

```sh
python -m backend.local
```

Open [the local replay](http://127.0.0.1:8765/). Click Create demo run and follow the green button. At the outage, retry the event and refresh the page. Both keep the paused state at v4. Restore power, approve, acknowledge C and record both remaining turns. Expand the response to see the JSON. SQLite persists under `.local/`. The loopback server uses a public development token, `local-demo`, and requires no packages.

### Handoff

- **M1 and M3** can use the [v1 contract](shared/README.md), [scenario](shared/scenario.json) and [integration notes](docs/integration.md). The backend uses a small reference scheduler and synthetic weather while teammate modules are absent.
- **M4** can use the [normal](shared/normal.json), [paused](shared/paused.json) and [restored](shared/restored.json) fixtures. The Mumbai API base is `https://0n8me2hcxc.execute-api.ap-south-1.amazonaws.com`. The allowed browser origin is `http://localhost:5173`. Read the [client and deployment guide](docs/integration.md) before using live writes.
- **Reviewers** can inspect [redacted Lambda and DynamoDB evidence](docs/aws-replay.md). The [SAM template](infrastructure/template.yaml) defines API Gateway, one Python Lambda, a DynamoDB table and a log group.

### Verify

Keep the local server running and open a second terminal. The first three commands need only Python. The last three add the mocked DynamoDB test and infrastructure linting.

```sh
python -m scripts.fixtures
python -m scripts.smoke
python -m unittest discover -s tests/api -v
python -m pip install -r requirements-dev.txt
python -m unittest discover -s tests/api -v
cfn-lint infrastructure/template.yaml
```

The test suite covers duplicate retries, concurrent requests, stale confirmations, partial turns, progress bounds, refresh, weather failure and a conditional database write. The live replay uses fictional field IDs. AI tools assisted with the backend, reference adapters, demo client, tests and deployment.

