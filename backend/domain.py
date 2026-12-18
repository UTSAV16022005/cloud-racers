"""Run state machine. The clock advances only through accepted demo actions."""

import re
from datetime import datetime
from . import providers


class Invalid(ValueError):
    pass


def require(condition, message):
    if not condition:
        raise Invalid(message)


def keys(obj, required, optional=()):
    require(isinstance(obj, dict) and set(required) <= obj.keys() <= set(required) | set(optional),
            "Expected keys: " + ", ".join(required))


def integer(value, low=0, high=1440):
    require(type(value) is int and low <= value <= high, f"Expected integer {low} to {high}")


def identifier(value):
    require(isinstance(value, str) and re.fullmatch(r"[A-Za-z0-9_-]{1,64}", value),
            "Use 1-64 letters, digits, underscores or hyphens for IDs")


def validate_scenario(data):
    keys(data, ("start", "window_min", "weather_mode", "fields"), ("location",))
    try:
        dt = datetime.fromisoformat(data["start"])
    except (TypeError, ValueError):
        raise Invalid("Expected ISO start with UTC offset") from None
    require(dt.utcoffset() is not None and not dt.second and not dt.microsecond,
            "Include the UTC offset and start at a whole minute")
    integer(data["window_min"], 1)
    require(data["weather_mode"] in ("DEMO", "LIVE"), "Expected DEMO or LIVE")
    if "location" in data or data["weather_mode"] == "LIVE":
        loc = data.get("location")
        require(isinstance(loc, str) and 0 < len(loc.strip()) <= 80, "Supply a location label")
    require(isinstance(data["fields"], list) and 1 <= len(data["fields"]) <= 6,
            "Supply one to six fields")
    seen = set()
    for f in data["fields"]:
        keys(f, ("id", "need_min", "done_min", "due_min", "priority", "misses"))
        identifier(f["id"])
        require(f["id"] not in seen, "Duplicate field")
        seen.add(f["id"])
        integer(f["need_min"], 1)
        integer(f["done_min"], 0, f["need_min"])
        integer(f["due_min"], 0, data["window_min"])
        integer(f["priority"], 1, 3)
        integer(f["misses"], 0, 1000000)


def validate_event(event):
    extra = {"APPROVE": (), "ACK": ("field_id",), "PROGRESS": ("field_id", "done_min"),
             "POWER_OFF": (), "POWER_ON": ()}
    kind = event.get("type") if isinstance(event, dict) else None
    require(isinstance(kind, str) and kind in extra, "Unknown event type")
    keys(event, ("event_id", "expected_version", "type", "at_min") + extra[kind])
    identifier(event["event_id"])
    integer(event["expected_version"], 1, 10**9)
    integer(event["at_min"])
    if "field_id" in event:
        identifier(event["field_id"])
    if "done_min" in event:
        integer(event["done_min"])


def totals(state, slots=()):
    planned = {s["field_id"] for s in slots}
    covered = [f for f in state["fields"] if not providers.remaining(f) or f["id"] in planned]
    return dict(completed=len(covered), points=sum(f["priority"] for f in covered))


def propose(state):
    state["weather"] = providers.weather(state)
    state["status"] = "PROPOSED"
    history = state["slots"][:state["history_count"]]
    best = providers.checked_plan(state, True)
    first = providers.checked_plan(state, False)
    state.update(slots=history + best["slots"], deferred=best["deferred"],
                 baseline_slots=history + first["slots"],
                 metrics=dict(optimised=totals(state, best["slots"]),
                              baseline=totals(state, first["slots"]), confirmed=totals(state)))
    if not best["slots"] and state["version"] > 1:
        state["status"] = "CLOSED"


def create(data, run_id):
    validate_scenario(data)
    state = dict(data, run_id=run_id, version=1, at_min=0, acknowledgements={},
                 slots=[], history_count=0, outages=[], review=[])
    propose(state)
    return state


def pause(state, at):
    fields = {f["id"]: f for f in state["fields"]}
    n = state["history_count"]
    history = state["slots"][:n]
    review = set(state["review"])
    for s in state["slots"][n:]:
        end = s["end_min"] - providers.remaining(fields[s["field_id"]])
        if end > s["start_min"]:
            history.append(dict(s, end_min=end))
        if end < min(at, s["end_min"]):
            review.add(s["field_id"])
    state["outages"].append(dict(start_min=at, end_min=None))
    confirmed = totals(state)
    state.update(status="PAUSED", slots=history, history_count=len(history), baseline_slots=history,
                 acknowledgements={}, review=sorted(review), deferred=[],
                 metrics=dict(confirmed=confirmed, optimised=confirmed, baseline=confirmed))


def apply(state, event):
    kind, at, status = event["type"], event["at_min"], state["status"]
    require(status != "CLOSED", "Run is closed")
    integer(at, state["at_min"], state["window_min"])
    active = state["slots"][state["history_count"]:]
    if kind == "POWER_OFF":
        require(status != "PAUSED", "Already paused")
        pause(state, at)
    elif kind == "POWER_ON":
        require(status == "PAUSED" and at > state["at_min"], "Expected a later restoration")
        state["outages"][-1]["end_min"] = at
        state["at_min"] = at
        propose(state)
    elif kind == "APPROVE":
        require(status == "PROPOSED" and at == state["at_min"], "Approve at proposal time")
        state["status"] = "APPROVED" if active else "CLOSED"
    else:
        require(status == "APPROVED", "An approved plan is required")
        fid = event["field_id"]
        turn = next((s for s in active if s["field_id"] == fid), None)
        require(turn is not None, "Field has no approved slot")
        field = next(f for f in state["fields"] if f["id"] == fid)
        if kind == "ACK":
            require(at < turn["end_min"], "Slot expired")
            if fid in state["acknowledgements"]:
                return
            state["acknowledgements"][fid] = dict(version=state["version"], at_min=at)
        else:
            require(turn["start_min"] <= at <= turn["end_min"], "Outside active turn")
            done = event["done_min"]
            integer(done, field["done_min"], field["need_min"] - (turn["end_min"] - at))
            if done == field["done_min"]:
                return
            field["done_min"] = done
            state["metrics"]["confirmed"] = totals(state)
            if totals(state) == state["metrics"]["optimised"] or at == state["window_min"]:
                state["status"] = "CLOSED"
    state["at_min"] = at
    state["version"] += 1
