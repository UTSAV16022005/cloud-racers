"""Keep confirmed work across a simulated interruption. No database or clock access."""


def freeze(state, at):
    fields = {f["id"]: f for f in state["fields"]}
    n = state["history_count"]
    history = state["slots"][:n]
    review = set(state["review"])
    for turn in state["slots"][n:]:
        f = fields[turn["field_id"]]
        # Slot duration already excludes any progress before this proposal.
        end = turn["end_min"] - (f["need_min"] - f["done_min"])
        if end > min(turn["end_min"], at) and end > turn["start_min"]:
            raise ValueError("Progress exceeds available power")
        if end > turn["start_min"]:
            history.append(dict(turn, end_min=end))
        if end < min(at, turn["end_min"]):
            review.add(f["id"])
    return history, sorted(review)
