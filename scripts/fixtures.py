"""Regenerate or compare the three full responses against the demo run."""

import json
from copy import deepcopy
import sys
from pathlib import Path

from backend.domain import apply, create

shared = Path(__file__).resolve().parents[1] / "shared"


def read(name):
    return json.loads((shared / f"{name}.json").read_text(encoding="utf-8"))


def check(write=False):
    state = create(read("scenario"), "rp-demo")
    frames = []
    for event in [None, *read("events")]:
        if event:
            apply(state, event)
        frames.append(deepcopy(state))
        name = {1: "normal", 4: "paused", 5: "restored"}.get(state["version"])
        if name:
            if write:
                (shared / f"{name}.json").write_text(json.dumps(state, indent=2) + "\n", encoding="utf-8")
            elif read(name) != state:
                raise ValueError(f"{name} has changed")
    if write:
        (shared / "replay.json").write_text(json.dumps(frames, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    elif frames != read("replay"):
        raise ValueError("Replay has changed")


if __name__ == "__main__":
    check("--write" in sys.argv)
