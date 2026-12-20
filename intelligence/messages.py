"""Build both languages from the same clock and authorised turn."""
from datetime import datetime, timedelta


def messages(state):
    start = datetime.fromisoformat(state["start"])
    def time(offset):
        return (start + timedelta(minutes=offset)).strftime("%H:%M")
    slots = {s["field_id"]: s for s in state["slots"][state["history_count"]:]}
    result = {}
    for f in state["fields"]:
        key = f["id"]
        slot = slots.get(key)
        label = time(state["at_min"])
        if f["done_min"] == f["need_min"]:
            en, hi = "Irrigation complete.", "सिंचाई पूरी हुई।"
        elif state["status"] == "PAUSED":
            en, hi = "Power off. Ignore the old time.", "बिजली बंद है। पुराने समय पर न आएँ।"
        elif not slot or state["status"] == "CLOSED":
            en, hi = "No turn this window.", "इस बार समय उपलब्ध नहीं है।"
        elif state["status"] == "PROPOSED":
            en, hi = "Wait for operator approval.", "संचालक की मंज़ूरी की प्रतीक्षा करें।"
        elif slot["end_min"] <= state["at_min"]:
            en, hi = "Turn ended. Check with operator.", "समय समाप्त। संचालक से बात करें।"
        else:
            label = time(slot["start_min"]) + "–" + time(slot["end_min"])
            if key in state["acknowledgements"]:
                en, hi = "Turn confirmed.", "समय की पुष्टि हो गई है।"
            elif state["outages"]:
                en, hi = "Revised turn. Please confirm.", "नया समय। कृपया पुष्टि करें।"
            else:
                en, hi = "Your turn. Please confirm.", "आपकी बारी। कृपया पुष्टि करें।"
        result[key] = {"en": f"Field {key} · {label} · v{state['version']} · {en}",
                       "hi": f"खेत {key} · {label} · v{state['version']} · {hi}"}
    return result
