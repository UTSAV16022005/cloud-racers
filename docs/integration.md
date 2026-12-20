# Backend integration and operations

## Browser and API

Use the URL without a trailing slash or stage suffix. The HTTP API accepts the origin `http://localhost:5173`. The local SQLite server listens at `http://127.0.0.1:8765`. Both implement the [same contract](../shared/README.md).

The public React app uses the [sessions API](../shared/README.md). The initial view is bundled with the app. An approval, outage shortcut, private link or new plan creates an isolated run. The operator browser stores the session ID and the five keys in local storage. Keep that device private. A farmer opens a link containing only their own key in the fragment. The client sends that key as a bearer header. The server stores only key fingerprints. Never share the operator browser profile, reveal a private QR in a video, or log authentication headers.

Expiry is checked on every session request. Access stops at 24 hours. DynamoDB TTL removes expired records asynchronously. SQLite retains inaccessible records until its development database is removed. Sessions are limited to 96 accepted event IDs. API Gateway targets one session creation per second with a burst of five. Its throttle is best effort and does not cap billing. All inputs are restricted to the four fictional fields and the simulated night.

The separate legacy /runs API below is for team testing. It accepts up to six fields. Its private team credential grants write access to legacy runs only. Anyone knowing a legacy run ID can read that example. The old API inspector remains available at /replay locally. The team token is never needed to try the public dashboard.

For M4, use a single client. Keep one pending event object until its response arrives. A network retry must resend that exact object, including its original expected_version. Display current from a conflict and ask for a fresh decision.

```js
const base = "https://0n8me2hcxc.execute-api.ap-south-1.amazonaws.com"
async function request(path, body, token) {
  const res = await fetch(base + path, body ? {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify(body)
  } : {})
  const result = await res.json()
  if (res.status === 409) return { state: result.current, review: true }
  if (!res.ok) throw Error(result.error || "Request failed")
  return { state: result, review: false }
}
```

### Copyable PowerShell requests

Start the local server first. These use the local demo credential only.

```powershell
$base = 'http://127.0.0.1:8765'
$auth = 'Authorization: Bearer local-demo'
$run = curl.exe -fsS -H $auth -H 'Content-Type: application/json' --data-binary '@shared/scenario.json' "$base/runs" | ConvertFrom-Json
$id = $run.run_id
curl.exe -fsS "$base/runs/$id"
$events = Get-Content -Raw shared/events.json | ConvertFrom-Json
foreach ($event in $events) {
    $event | ConvertTo-Json -Compress | curl.exe -fsS -H $auth -H 'Content-Type: application/json' --data-binary '@-' "$base/runs/$id/events"
}
```

### M1 and M3 interfaces

- Export `optimization.scheduler.plan(state)` and `optimization.baseline.baseline(state)`. Each gets a private copy after weather resolution. Start at `state["at_min"]`, use the original `window_min`, and subtract cumulative `done_min`. Return only future turns under slots, plus deferred entries with field_id and reason. Preserve confirmed history in the API layer. The adapter checks timing, unique assignments and complete coverage. It derives counts from field IDs.
- Export `intelligence.weather.get_weather(location, window)`. The location is a text label. The second argument contains start, window_min and weather_mode. Return JSON-safe data with status LIVE, STALE, DEMO or UNAVAILABLE and source_time. Enforce a short network timeout in the provider. Coordinator priorities stay unchanged.
- The scheduler checks all feasible prefixes for up to six fields. The fixed synthetic sample is dated 17 December at 20:00 IST. LIVE accepts Bengaluru. The local adapter returned a correctly matched hour from Open-Meteo on 20 December. The demo never switches to actual weather automatically.
- Review intentional fixture changes before running `python -m scripts.fixtures --write`. Rebuild the dashboard afterwards. The staging script copies the compiled dashboard, Python modules and JSON samples. If the modules introduce nonstandard dependencies, package those for Lambda before redeploying.

### Persistence

Each DynamoDB item holds run_id, version, status, revision and a JSON payload containing the run and accepted event fingerprints. Session rows also have expires_at for DynamoDB TTL. The response excludes event fingerprints and key hashes. Every conditional write checks stored revision and version. Revision also tracks accepted no-ops so they cannot overwrite each other. A concurrent write triggers a consistent read and a fresh retry-ID check before a version comparison. The demo caps requests at 32 KiB and legacy /runs at 1,024 event IDs. Legacy records do not expire automatically.

## AWS operations

The deployed stack is `raat-paani-m2` in `ap-south-1`. A separate stack named `raat-paani-m2-artifacts` holds the private code bucket. The deployed SAM template uses the staged Lambda ZIP in S3. CloudFormation expands the SAM transform. The function only needs GetItem and PutItem on the runs table plus logging. The legacy write credential is checked against a SHA-256 digest in Lambda. Log retention is seven days. HTTP Gateway throttles the demo. Requests and storage can incur charges.

The original deployment computer keeps its demo token in the current user's local application data under `RaatPaani/mumbai.token`. A teammate should receive it through a private channel or use the local demo. It is an application token, independent of AWS credentials.

```powershell
python -m scripts.smoke https://0n8me2hcxc.execute-api.ap-south-1.amazonaws.com --token-file "$env:LOCALAPPDATA/RaatPaani/mumbai.token"
```

For a fresh **separate** stack in CloudShell, upload the source ZIP, extract it, change into the project root and run the following in Bash. Review the SAM change set before confirming. This creates another deployment and can incur charges. The existing Mumbai API already works.

```bash
set -eu
umask 077
python3 -m scripts.stage
sam validate --lint --template-file infrastructure/template.yaml --region ap-south-1
TOKEN_PATH="$HOME/.raat-paani-demo-token"
test -s "$TOKEN_PATH" || python3 -c 'import secrets; print(secrets.token_urlsafe(36), end="")' > "$TOKEN_PATH"
HASH=$(sha256sum "$TOKEN_PATH" | cut -d' ' -f1)
sam deploy --template-file infrastructure/template.yaml --stack-name raat-paani-demo \
  --region ap-south-1 --resolve-s3 --capabilities CAPABILITY_IAM --confirm-changeset \
  --parameter-overrides "WriteTokenHash=$HASH" "FrontendOrigin=http://localhost:5173"
URL=$(aws cloudformation describe-stacks --region ap-south-1 --stack-name raat-paani-demo \
  --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue" --output text)
python3 -m scripts.smoke "$URL" --token-file "$TOKEN_PATH"
```

For an update to the existing stack, reuse its private token digest and original stack name. Changing the digest rotates the team token. The dashboard uses same-origin requests. Keep the allowed origin exact.

### SAM local fallback

With Docker, Python and SAM CLI available, use a warm container. The SAM-local branch uses temporary SQLite inside that container. Restarting the container loses state. This mode has no AWS evidence.

```bash
python3 -m scripts.stage
HASH=$(python3 -c 'import hashlib; print(hashlib.sha256(b"local-demo").hexdigest())')
sam local start-api --template infrastructure/template.yaml --warm-containers EAGER --parameter-overrides "WriteTokenHash=$HASH"
# In another terminal
python3 -m scripts.smoke http://127.0.0.1:3000
```

### After the demo

Keep the live resources until the team no longer needs them. To retire the Mumbai deployment, export any evidence required first. Deleting the application stack removes the runs table and log group. Empty only its dedicated artifact bucket before deleting the artifact stack. Check the CloudFormation resource list and AWS billing after cleanup.
