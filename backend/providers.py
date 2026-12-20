"""Validate the solver independently of its search strategy."""
from datetime import datetime, timedelta
from copy import deepcopy
from optimization.scheduler import plan, remaining
from optimization.baseline import baseline
from intelligence.weather import get_weather


def weather(state):
    location = state.get("location", "Demo village, India")
    start = datetime.fromisoformat(state["start"]) + timedelta(minutes=state["at_min"])
    window = dict(start=start.isoformat(), window_min=state["window_min"] - state["at_min"],
                  weather_mode=state["weather_mode"])
    try:
        return get_weather(location, window)
    except (TimeoutError, OSError):
        return dict(status="UNAVAILABLE", location=location, source_time=None)


def checked_plan(state, optimise):
    fn = plan if optimise else baseline
    result = fn(deepcopy(state))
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
