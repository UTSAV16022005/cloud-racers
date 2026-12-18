"""Run a real HTTP replay. Never log authorization headers or AWS account details."""
import argparse
import json
import os
from pathlib import Path
import sys
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from scripts.fixtures import read


def smoke(base, token):
    def send(path, data=None, expected=200):
        url = base.rstrip("/") + path
        headers = {"Content-Type": "application/json"}
        body = None
        if data is not None:
            body = json.dumps(data).encode()
            headers["Authorization"] = "Bearer " + token
        try:
            response = urlopen(Request(url, data=body, headers=headers), timeout=20)
        except HTTPError as exc:
            response = exc
        with response:
            raw = response.read()
            if response.status != expected:
                raise RuntimeError(f"{path} returned {response.status}, expected {expected}: {raw[:160]!r}")
            result = json.loads(raw)
        state = result.get("current", result)
        action = "GET" if data is None else data.get("type", "CREATE")
        print(f"{response.status} {action:10} v{state['version']} {state['status']}", flush=True)
        return state

    def verify(check, label):
        if not check:
            raise RuntimeError("Mismatch: " + label)

    events = read("events")
    initial = send("/runs", read("scenario"), 201)
    path = "/runs/" + initial["run_id"]
    print("Run", initial["run_id"])
    verify(initial["metrics"]["optimised"] == {"completed": 4, "points": 9}, "normal")
    for i, event in enumerate(events):
        state = send(path + "/events", event)
        verify(state["version"] == i + 2, "version")
        if i == 0:
            other = dict(events[2], event_id="competing", expected_version=1, at_min=0)
            verify(send(path + "/events", other, 409) == state, "two updates from v1")
        elif i == 2:
            verify(state["status"] == "PAUSED", "pause")
            verify(send(path + "/events", event) == state, "retry")
            verify(send(path) == state, "refresh")
            stale = dict(events[5], event_id="old-ack", expected_version=2, at_min=45)
            verify(send(path + "/events", stale, 409) == state, "old ACK")
        elif i == 3:
            verify(state["metrics"]["optimised"] == {"completed": 3, "points": 8}, "revised")
            verify(state["metrics"]["baseline"] == {"completed": 2, "points": 4}, "baseline")
            verify([s["field_id"] for s in state["slots"]] == list("ACD"), "order")
            verify([s["field_id"] for s in state["baseline_slots"]] == list("AB"), "first come")
            verify(state["deferred"][0]["field_id"] == "B", "deferral")
            print("Projected A+C+D = 8 points, first come A+B = 4 points")
        elif i == 5:
            verify("C" in state["acknowledgements"], "acknowledgement")
    verify(state["status"] == "CLOSED" and state["metrics"]["confirmed"]["points"] == 8, "close")
    verify(send(path) == state, "persistence")
    print("PASS")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("base", nargs="?", default="http://127.0.0.1:8765")
    parser.add_argument("--token-file", type=Path)
    args = parser.parse_args()
    local = args.base.rstrip("/") in ("http://127.0.0.1:8765", "http://127.0.0.1:3000")
    token = args.token_file.read_text().strip() if args.token_file else os.getenv("RAAT_TOKEN")
    if not local and (not args.base.startswith("https://") or not token):
        sys.exit("Remote smoke test requires HTTPS and RAAT_TOKEN or --token-file")
    smoke(args.base, token or "local-demo")
