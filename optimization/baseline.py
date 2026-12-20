"""Keep arrival order, skipping turns that cannot finish."""
from .scheduler import remaining, render


def baseline(state):
    chosen = []
    at = state["at_min"]
    for field in state["fields"]:
        duration = remaining(field)
        if duration and at + duration <= min(field["due_min"], state["window_min"]):
            chosen.append(field)
            at += duration
    return render(state, chosen)
