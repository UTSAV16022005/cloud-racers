"""Isolated, expiring demo runs. Keys never appear in the database or URL path."""
import hashlib
import hmac
import re
import secrets
import time
from . import domain, providers

DAY = 24 * 3600
OPERATOR = "operator"


def fingerprint(key):
    return hashlib.sha256(key.encode()).hexdigest()


def create_session(store, data, log):
    domain.validate_scenario(data)
    domain.require(data["start"] == "2026-12-17T20:00:00+05:30" and
                   data["window_min"] == 180 and data["weather_mode"] == "DEMO" and
                   "location" not in data, "Use the three-hour winter simulation")
    domain.require([f["id"] for f in data["fields"]] == list("ABCD") and
                   all(f["done_min"] == 0 and 5 <= f["need_min"] <= 180 and
                       f["need_min"] <= f["due_min"] and f["misses"] <= 10
                       for f in data["fields"]), "Use four feasible, fictional field requests")
    run_id = "s-" + secrets.token_hex(16)
    state = domain.create(data, run_id)
    state.update(activity=[], expires_at=int(time.time()) + DAY)
    keys = {name: secrets.token_urlsafe(32) for name in [OPERATOR, *"ABCD"]}
    record = dict(state=state, revision=1, processed_ids={},
                  access={role: fingerprint(value) for role, value in keys.items()})
    log.update(run_id=run_id, event_type="CREATE")
    if not store.save(record, None):
        return 409, {"error": "Please retry session creation"}, "collision"
    return 201, dict(state, keys=keys), "created"


def guard(state, event):
    """The operator cannot jump the clock past a turn or acknowledge for a farmer."""
    if event["type"] in ("ACK", "POWER_OFF"):
        domain.require(event["at_min"] == state["at_min"], "Review the current clock")
    if event["type"] == "PROGRESS":
        active = state["slots"][state["history_count"]:]
        field = next((f for f in state["fields"] if f["id"] == event["field_id"]), None)
        domain.require(field and any(s["field_id"] == field["id"] and
                       s["start_min"] <= state["at_min"] < s["end_min"] for s in active),
                       "Record the active field first")
        domain.require(event["done_min"] - field["done_min"] == event["at_min"] - state["at_min"],
                       "Advance by the confirmed minutes")


def view(state, role):
    if role == OPERATOR:
        return state
    # No other field's allocation, receipt or turn history is visible on a farmer link.
    public = {k: state[k] for k in ("run_id", "start", "version", "at_min", "status",
                                     "expires_at", "window_min")}
    public["field"] = next(f for f in state["fields"] if f["id"] == role)
    public["message"] = state["messages"][role]
    public["acknowledged"] = role in state["acknowledgements"]
    public["revised"] = bool(state["outages"])
    public["deferred"] = any(d["field_id"] == role for d in state["deferred"])
    public["slot"] = None
    if state["status"] == "APPROVED":
        public["slot"] = next((s for s in state["slots"][state["history_count"]:]
                               if s["field_id"] == role and s["end_min"] > state["at_min"]), None)
    return public


def options(state):
    """Group consecutive restart minutes giving the same ordered plan and baseline."""
    domain.require(state["status"] == "PAUSED", "Pause before evaluating restart options")
    rows = []
    for restart in range(state["at_min"] + 1, state["window_min"] + 1):
        candidate = dict(state, at_min=restart, status="PROPOSED")
        result = {}
        for key, optimise in (("optimised", True), ("baseline", False)):
            slots = (providers.plan if optimise else providers.baseline)(candidate)["slots"]
            result[key] = dict(domain.totals(candidate, slots), order=[s["field_id"] for s in slots])
        if rows and rows[-1]["plans"] == result:
            rows[-1]["until"] = restart
        else:
            rows.append(dict(first=restart, until=restart, plans=result))
    return dict(version=state["version"], ranges=rows)


def route(request, store, log, parse, process):
    http = request["requestContext"]["http"]
    path, method = http["path"], http["method"]
    if path == "/sessions" and method == "POST":
        data = parse(request)
        if data is None:
            return 400, {"error": "Malformed JSON"}, "bad_json"
        return create_session(store, data, log)
    match = re.fullmatch(r"/sessions/(s-[0-9a-f]{32})(/events|/options)?", path)
    if not match or method != ("POST" if match[2] == "/events" else "GET"):
        return 404, {"error": "Unknown route"}, "missing"
    key, action = match.groups()
    log.update(run_id=key, event_type="READ")
    auth = next((v for k, v in (request.get("headers") or {}).items()
                 if k.lower() == "authorization"), "")
    if not auth.startswith("Bearer "):
        return 401, {"error": "Use the full private link"}, "unauthorized"
    item = store.load(key)
    signature = fingerprint(auth[7:])
    role = next((name for name, value in (item or {}).get("access", {}).items()
                 if hmac.compare_digest(signature, value)), None)
    if not role:
        return 403, {"error": "Invalid or expired private link"}, "forbidden"
    state = item["state"]
    if state["expires_at"] <= time.time():
        return 410, {"error": "The session expired. Request a new link."}, "expired"
    if not action:
        return 200, view(state, role), "read"
    if action == "/options":
        if role != OPERATOR:
            return 403, {"error": "Operator only"}, "forbidden"
        log["event_type"] = "OPTIONS"
        return 200, options(state), "preview"
    event = parse(request)
    if event is None:
        return 400, {"error": "Malformed JSON"}, "bad_json"
    domain.validate_event(event)
    if (role == OPERATOR and event["type"] == "ACK") or (role != OPERATOR and
            (event["type"] != "ACK" or event["field_id"] != role)):
        return 403, {"error": "Action unavailable for this link"}, "forbidden"
    log["event_type"] = event["type"]
    code, result, outcome = process(store, key, event)
    if code == 200:
        result = view(result, role)
    elif "current" in result:
        result["current"] = view(result["current"], role)
    return code, result, outcome
