# Raat Paani

**Should I leave for the pump, or wait at home?** Four farmers share a three-hour power window on a cold December night. When power fails, a farmer's old time can be more misleading than no time at all. Raat Paani withdraws that instruction, preserves completed work and tells each farmer when a new turn is approved.

[**Open the live app**](https://0n8me2hcxc.execute-api.ap-south-1.amazonaws.com/) · [AWS evidence](docs/verified-run.json) · [135-case evaluation](docs/outage-sweep.json) · [Demo script](docs/demo-script.md)

## Try the one-minute difference

![The operator's opening screen with the moon rising over the pump and a choice to approve or try an outage](docs/moonrise.png)

The introduction plays once per tab. Press **Esc** to skip it. Scroll through the moonrise or tap the down arrow to reach the schedule. The same pump controls are available beside the timeline. Private farmer links open the turn directly.

1. Choose **Try outage**. The app approves the example plan, records A's 45 minutes and cuts power at 20:45. Refresh to check the pause persists.
2. Tap **21:45** and **21:46**. At 21:45, C can finish by 22:15 and D by 22:45. A minute later, C can no longer meet its deadline. The slider explores possibilities without issuing instructions.
3. Choose **45m**, restore at **21:30** and approve the revision. Compare the two schedules to see why B waits.
4. Select **Share turn** and scan the QR on another phone, or open the private link in a second tab. Confirm C. Watch the operator receive the acknowledgement with zero additional minutes of work.
5. Finish C and D. Open **Activity** to export the run. Change a deadline under **New plan** and try a different outcome.

The initial preview costs no database write. Your first action creates a real isolated session on AWS in Mumbai. No sign-in or shared team secret is needed. Session access ends after 24 hours.

<p align="center">
<img src="docs/operator.png" width="70%" alt="Power is off. Previewing a return at 21:45 keeps C and D on schedule.">
<img src="docs/farmer.png" width="27%" alt="Field C sees the revised 21:30 to 22:00 turn and can confirm receipt.">
</p>

## What we measured

| Same four requests | Completed | Priority points |
| --- | --- | ---: |
| No interruption | A, C, D, B | 9 |
| 45-minute outage, arrival order | A, B | 4 |
| 45-minute outage, optimised | A, C, D | 8 |

Both outage plans start with 45 confirmed minutes for A and 90 remaining minutes. C and D require 60 minutes together and add five points. B alone requires 75 minutes and adds one. The revised plan leaves 30 minutes unused because a full turn must fit.

We varied the interruption after A from 1 through 135 minutes. An independent verifier enumerated field subsets in earliest-deadline order and checked the best possible score and completion count at every minute.

| Result across 135 simulated restarts | Cases |
| --- | ---: |
| Higher priority than arrival order | 60 |
| Tied on priority | 75 |
| Lower priority | 0 |
| One more field finished | 45 |
| Optimum verified independently | 135 |

These counts describe one fictional scenario with equally weighted interruption lengths. They are **not** estimates of real outage probabilities, crop yield, water savings or income. The scheduler maximises agreed points before completion count. It does not guarantee fairness or connect to pump hardware.

## How a turn reaches a phone

```mermaid
flowchart LR
  O[Operator] -->|Approve, pause, restore| A[API Gateway]
  F[Farmer link] -->|Check one field or acknowledge| A
  A --> L[Python Lambda]
  L --> S[Scheduler + arrival-order comparison]
  L -->|Conditional save| D[(DynamoDB)]
  L -->|Redacted events| C[CloudWatch]
```

- **Planning.** The [scheduler](optimization/scheduler.py) checks feasible prefixes for up to six fields. Ties favour more completed fields, then earlier missed turns served, then deadline and field ID. The public app uses four editable requests.
- **Reliability.** [Conditional writes](backend/storage.py) save state, version and event fingerprints together. Repeating an accepted event returns current state. An obsolete confirmation gets HTTP 409. The operator retains confirmed partial work through multiple cuts.
- **Access.** [Session keys](backend/sessions.py) separate operator updates from each farmer's receipt. Links are bearer credentials. Anyone holding a link can see and confirm that field until expiry. The operator browser holds the keys and can preview each role. This is a fictional demonstration, not verified identity.
- **Communication.** English and Hindi text work without audio. Speech depends on available browser voices. Visible tabs poll every ten seconds and recheck on focus. A failed connection disables confirmation until a successful refresh. Keep field links private.
- **Weather.** The [dated synthetic reading](intelligence/demo.json) keeps the winter case reproducible. A separate [Open-Meteo adapter](intelligence/weather.py) accepts Bengaluru on the team API. Weather never assigns priority or irrigation time.

## Run locally

Python 3.11 or newer is sufficient. A compiled React dashboard is included.

```sh
python -m backend.local
```

Open [the dashboard](http://127.0.0.1:8765/) and use a second tab for the farmer view. The local server binds to loopback and persists in SQLite. Use the hosted site for a second physical device.

In another terminal, run the following checks.

```sh
python -m pip install -r requirements-dev.txt
python -m unittest discover -s tests -v
python -m scripts.fixtures
python -m scripts.benchmark
python -m scripts.session_smoke
python -m scripts.smoke
cfn-lint infrastructure/template.yaml
```

For browser checks, install Playwright and the Chromium build. The test isolates farmer and operator storage and covers desktop, 360 px mobile, changed requests, language switching, refresh, receipt and partial work.

```sh
python -m pip install playwright
python -m playwright install chromium
python -m scripts.browser_check
```

To rebuild the dashboard and stage Lambda, use Node.js and npm.

```sh
npm --prefix frontend ci
npm --prefix frontend run build
python -m scripts.stage
```

[API reference](shared/README.md) · [Deployment, credentials and teardown](docs/integration.md) · [Live test results](docs/verified-run.json)

## Credits and disclosure

Cloud Racers · AWS Winter Hacks 2026. AI tools assisted with design, implementation, testing, deployment, documentation and video editing. The video includes real browser interactions, screen captures, synthetic narration and redacted AWS traces. The landscape is original SVG artwork. [Open-Meteo](https://open-meteo.com/) supplies optional weather data. [Third-party notices](docs/third-party.txt) cover React, React DOM, Scheduler, Lucide, QRCode.react, Manrope, Lenis and GSAP. The Hindi text still needs a fluent teammate's review.
