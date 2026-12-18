# Backend integration and operations

## Browser and API

Use the URL without a trailing slash or stage suffix. The HTTP API accepts the origin `http://localhost:5173`. The local SQLite server listens at `http://127.0.0.1:8765`. Both implement the [same contract](../shared/README.md).

Use a private runtime prompt for the demo bearer token. Keep it out of frontend bundles, version control, videos, URLs and console logs. The token gives its holder write access to **all** demo runs. GET uses a random run ID and has no further access control. Use only fictional data. This prototype has no per-farmer authentication or production tenancy.

For a quick browser test against the deployed Mumbai API, stop any other development server on 5173 first, run `python -m backend.local --port 5173` and open [the AWS replay](http://localhost:5173/?aws). Check for the AWS Mumbai label. The page sends the entered demo token directly to the API. Only the run ID persists after refresh. Re-enter the token for another write. The ordinary page without the query uses local storage on the server. This is a backend test page, separate from M4’s React app.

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
- The included fallback is exhaustive for up to six fields. The sample forecast is synthetic and uses the run start as its source time. LIVE needs a location and returns UNAVAILABLE without M3. No live weather has been verified.
- After integration run both test commands in the root README. Review any intentional fixture changes before running `python -m scripts.fixtures --write`. The staging script copies Python and JSON from the teammate packages. If they introduce nonstandard dependencies, package those for Lambda before redeploying.

### Persistence

Each DynamoDB item holds run_id, version, status, revision and a JSON payload containing the run and accepted event fingerprints. Only the public run is returned. Every conditional write checks stored revision and version. Revision also tracks accepted no-ops so they cannot overwrite each other. A concurrent write triggers a consistent read and a fresh retry-ID check before a version comparison. The demo caps requests at 32 KiB and each run at 1,024 event IDs. No expiry is configured for saved runs.

## AWS operations

The deployed stack is `raat-paani-m2` in `ap-south-1`. A separate stack named `raat-paani-m2-artifacts` holds the private code bucket. The deployed SAM template uses the staged Lambda ZIP in S3. CloudFormation expands the SAM transform. The function only needs GetItem and PutItem on the runs table plus logging. The write credential is checked against a SHA-256 digest in Lambda. Log retention is seven days. HTTP Gateway throttles the demo. Requests and storage can incur charges.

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

For an update to the existing stack, reuse its private token digest and original stack name. Changing the digest rotates the token. Update the API base in the client when moving stacks. Keep the allowed origin exact.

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
