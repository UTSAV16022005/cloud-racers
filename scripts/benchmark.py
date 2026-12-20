"""Verify the post-A outage sweep using an independent earliest-deadline subset check."""
import json
from itertools import combinations
from pathlib import Path
from statistics import mean

from backend.sessions import options
from scripts.fixtures import read


def oracle(state, start):
    # With no release times or changeovers, any feasible set is feasible
    # in earliest-deadline order. This verifier never calls the solver.
    finished = [f for f in state["fields"] if f["need_min"] == f["done_min"]]
    pending = sorted([f for f in state["fields"] if f not in finished], key=lambda f: f["due_min"])
    best = (0, 0)
    for size in range(len(pending)+1):
        for subset in combinations(pending, size):
            cursor = start
            for field in subset:
                cursor += field["need_min"] - field["done_min"]
                if cursor > min(field["due_min"], state["window_min"]):
                    break
            else:
                chosen = finished + list(subset)
                best = max(best, (sum(f["priority"] for f in chosen), len(chosen)))
    return best


def measure():
    state = read("paused")
    rows = options(state)["ranges"]
    cases = []
    for row in rows:
        best, first = (row["plans"][key] for key in ("optimised", "baseline"))
        for minute in range(row["first"], row["until"]+1):
            if oracle(state, minute) != (best["points"], best["completed"]):
                raise ValueError(f"Incorrect optimum at minute {minute}")
            cases.append((minute, best["points"]-first["points"], best["completed"]-first["completed"]))
    assert [t for t, _, _ in cases] == list(range(46,181))
    return {
        "scope": "Fixed four-field scenario with A finished. Every whole-minute outage from 1 to 135 min, equally weighted.",
        "cases": len(cases),
        "oracle_matches": len(cases),
        "higher_priority": sum(gain > 0 for _, gain, _ in cases),
        "equal_priority": sum(gain == 0 for _, gain, _ in cases),
        "lower_priority": sum(gain < 0 for _, gain, _ in cases),
        "extra_field": sum(count > 0 for _, _, count in cases),
        "mean_point_gain": round(mean(gain for _, gain, _ in cases), 3),
        "ranges": rows
    }


if __name__ == "__main__":
    print(json.dumps(measure(), indent=2))
