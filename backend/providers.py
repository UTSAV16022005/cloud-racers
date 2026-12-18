"""Adapters for the team's pure planner and weather modules."""

from copy import deepcopy
from itertools import permutations

try:
    from optimization.scheduler import plan
    from optimization.baseline import baseline
except ModuleNotFoundError as exc:
    if exc.name != "optimization":
        raise
    plan = baseline = None

try:
    from intelligence.weather import get_weather
except ModuleNotFoundError as exc:
    if exc.name != "intelligence":
        raise
    get_weather = None


def weather(state):
    location = state.get("location", "Demo village, India")
    window = {key: state[key] for key in ("start", "window_min", "weather_mode")}
    if get_weather:
        try:
            sample = get_weather(location, window)
            if isinstance(sample, dict) and sample.get("status") in (
                "LIVE", "STALE", "DEMO", "UNAVAILABLE"
            ):
                return sample
        except (TimeoutError, OSError):
            pass
    elif state["weather_mode"] == "DEMO":
        return dict(status="DEMO", location=location, source="Synthetic cold-night fixture",
                    source_time=state["start"], temp_c=4, dew_point_c=2, wind_kmh=5)
    return dict(status="UNAVAILABLE", location=location, source_time=None)


def remaining(field):
    return field["need_min"] - field["done_min"]


def slot(field, start):
    return dict(field_id=field["id"], start_min=start, end_min=start + remaining(field))


def reference(state, optimise):
    """Offline substitute while M1's package is absent. At most 6! orders."""
    pending = [f for f in state["fields"] if remaining(f)]
    end = state["window_min"]

    def schedule(order):
        cursor = state["at_min"]
        chosen = []
        for f in order:
            if cursor + remaining(f) <= min(end, f["due_min"]):
                chosen.append(f)
                cursor += remaining(f)
        return chosen

    def rank(group):
        return (-sum(f["priority"] for f in group), -len(group),
                -sum(f["misses"] for f in group),
                [(f["due_min"], f["id"]) for f in group])

    chosen = min(map(schedule, permutations(pending)), key=rank) if optimise else schedule(pending)
    cursor = state["at_min"]
    slots, deferred = [], []
    for f in chosen:
        slots.append(slot(f, cursor))
        cursor = slots[-1]["end_min"]
    for f in pending:
        if f in chosen:
            continue
        deadline = f["due_min"] < end and cursor + remaining(f) > f["due_min"]
        available = max(0, min(end, f["due_min"]) - cursor)
        points = sum(g["priority"] for g in chosen)
        names = " and ".join(g["id"] for g in chosen)
        why = f"{names} together score {points} points. " if len(chosen) > 1 else ""
        unit = "point" if f["priority"] == 1 else "points"
        why += (f"{available} min left before the limit. {f['id']} needs "
                f"{remaining(f)} min for {f['priority']} {unit}.")
        deferred.append(dict(field_id=f["id"], reason="DEADLINE" if deadline else "NO_TIME",
                             explanation=why))
    return dict(slots=slots, deferred=deferred)


def checked_plan(state, optimise):
    fn = plan if optimise else baseline
    result = fn(deepcopy(state)) if fn else reference(state, optimise)
    pending = {f["id"]: f for f in state["fields"] if remaining(f)}
    cursor = state["at_min"]
    for s in result["slots"]:
        f = pending.pop(s["field_id"])
        start, end = s["start_min"], s["end_min"]
        if (type(start) is not int or type(end) is not int or start < cursor
                or end > min(state["window_min"], f["due_min"])
                or end - start != remaining(f)):
            raise ValueError("Invalid planner slot")
        cursor = end
    for d in result["deferred"]:
        pending.pop(d["field_id"])
        if not d["reason"]:
            raise ValueError("Missing deferral reason")
    if pending:
        raise ValueError("Incomplete plan")
    return result
