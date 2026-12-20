"""Enumerate feasible prefixes. A turn always finishes before another begins."""


def remaining(field):
    minutes = field["need_min"] - field["done_min"]
    if not 0 <= minutes <= field["need_min"]:
        raise ValueError("Invalid progress")
    return minutes


def rank(order):
    return (-sum(f["priority"] for f in order), -len(order),
            -sum(f["misses"] for f in order),
            [(f["due_min"], f["id"]) for f in order])


def prefixes(fields, at, end):
    yield ()
    for i, f in enumerate(fields):
        finish = at + remaining(f)
        if finish <= min(end, f["due_min"]):
            for tail in prefixes(fields[:i] + fields[i+1:], finish, end):
                yield (f, *tail)


def render(state, chosen):
    cursor = state["at_min"]
    slots, deferred = [], []
    for f in chosen:
        end = cursor + remaining(f)
        slots.append(dict(field_id=f["id"], start_min=cursor, end_min=end))
        cursor = end
    points = sum(f["priority"] for f in chosen)
    names = " and ".join(f["id"] for f in chosen)
    for f in state["fields"]:
        if not remaining(f) or f in chosen:
            continue
        limit = min(state["window_min"], f["due_min"])
        available = max(0, limit - cursor)
        why = f"{names} together score {points} points. " if len(chosen) > 1 else ""
        unit = "point" if f["priority"] == 1 else "points"
        why += (f"{available} min left before the limit. {f['id']} needs "
                f"{remaining(f)} min for {f['priority']} {unit}.")
        deferred.append(dict(field_id=f["id"], explanation=why,
                             reason="DEADLINE" if limit < state["window_min"] else "NO_TIME"))
    return dict(slots=slots, deferred=deferred, completed=len(slots), points=points)


def plan(state):
    if len(state["fields"]) > 6:
        raise ValueError("At most six fields")
    fields = [f for f in state["fields"] if remaining(f)]
    return render(state, min(prefixes(fields, state["at_min"], state["window_min"]), key=rank))
