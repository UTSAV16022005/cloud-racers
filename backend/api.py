"""API Gateway HTTP API v2 handler, shared with the localhost HTTP adapter."""

import base64
import binascii
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import time
import uuid
from functools import lru_cache

from . import domain, sessions
from .storage import Dynamo, SQLite

MAX_EVENTS = 1024


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def process(store, key, event):
    item = store.load(key)
    if not item:
        return 404, {"error": "Unknown run"}, "missing"
    if event is None:
        return 200, item["state"], "read"
    if not isinstance(event, dict):
        raise domain.Invalid("Expected an event object")
    eid = event.get("event_id")
    domain.identifier(eid)
    fingerprint = digest(json.dumps(event, sort_keys=True, separators=(",", ":")))
    for _ in range(4):
        state = item["state"]
        previous = item["processed_ids"].get(eid)
        if previous is not None:
            if previous == fingerprint:
                return 200, state, "replay"
            return 409, dict(error="Event ID reused", current=state), "id_conflict"
        domain.validate_event(event)
        if event["expected_version"] != state["version"]:
            return 409, dict(error="Stale version", current=state), "version_conflict"
        limit = 96 if "access" in item else MAX_EVENTS
        if len(item["processed_ids"]) >= limit:
            raise domain.Invalid("Demo event limit reached")
        revision = item["revision"]
        item["prior_version"] = state["version"]
        if "access" in item:
            sessions.guard(state, event)
        domain.apply(state, event)
        if "access" in item and state["version"] != item["prior_version"]:
            state["activity"].append({k: event[k] for k in ("type", "field_id", "at_min", "done_min") if k in event})
        item["processed_ids"][eid] = fingerprint
        item["revision"] += 1
        if store.save(item, revision):
            return 200, state, "accepted"
        # A concurrent request may have committed this exact ID, or a no-op.
        item = store.load(key)
    return 409, dict(error="Concurrent updates", current=item["state"]), "contention"


def parse_body(request):
    raw = request.get("body") or ""
    if len(raw) > 32768:
        raise domain.Invalid("Request too large")
    try:
        if request.get("isBase64Encoded"):
            raw = base64.b64decode(raw, validate=True).decode()
        data = json.loads(raw)
    except (ValueError, RecursionError, binascii.Error):
        return None
    if not isinstance(data, dict):
        raise domain.Invalid("Expected a JSON object")
    return data


@lru_cache(maxsize=1)
def cloud_store():
    if os.environ.get("AWS_SAM_LOCAL") == "true":
        return SQLite("/tmp/raat-paani.db")
    import boto3
    return Dynamo(boto3.resource("dynamodb").Table(os.environ["RUNS_TABLE"]))


def route(request, store, token_hash, log):
    http = request["requestContext"]["http"]
    method, path = http["method"], http["path"]
    if path == "/sessions" or path.startswith("/sessions/"):
        return sessions.route(request, store or cloud_store(), log, parse_body, process)
    match = re.fullmatch(r"/runs/([A-Za-z0-9_-]{1,64})(/events)?", path)
    if match and match[1].startswith("s-"):
        return 404, {"error": "Unknown run"}, "missing"
    if method == "GET" and match and not match[2]:
        log.update(run_id=match[1], event_type="READ")
        return process(store or cloud_store(), match[1], None)
    if method != "POST" or not (path == "/runs" or (match and match[2])):
        return 404, {"error": "Unknown route"}, "missing"
    headers = {k.lower(): v for k, v in (request.get("headers") or {}).items()}
    auth = headers.get("authorization", "")
    if (not auth.startswith("Bearer ") or not auth[7:] or not token_hash
            or not hmac.compare_digest(digest(auth[7:]), token_hash)):
        return 401, {"error": "Write token required"}, "unauthorized"
    data = parse_body(request)
    if data is None:
        return 400, {"error": "Malformed JSON"}, "bad_json"
    if match:
        kind = data.get("type")
        log.update(run_id=match[1], event_type=kind if kind in
                   ("APPROVE", "ACK", "PROGRESS", "POWER_OFF", "POWER_ON") else "UNKNOWN")
        return process(store or cloud_store(), match[1], data)
    run_id = "rp-" + uuid.uuid4().hex
    log.update(run_id=run_id, event_type="CREATE")
    state = domain.create(data, run_id)
    item = dict(state=state, processed_ids={}, revision=1)
    if not (store or cloud_store()).save(item, None):
        return 409, {"error": "Retry creation"}, "collision"
    return 201, state, "created"


def handle(request, store=None, token_hash=None):
    started = time.perf_counter()
    log = dict(run_id=None, event_type=None)
    try:
        code, result, outcome = route(request, store, token_hash, log)
    except domain.Invalid as exc:
        code, result, outcome = 422, {"error": str(exc)}, "invalid"
    except Exception as exc:
        code, result, outcome = 500, {"error": "Run service failed"}, type(exc).__name__
    log.update(version=result.get("current", result).get("version"), status_code=code,
               outcome=outcome, duration_ms=round((time.perf_counter() - started) * 1000, 2))
    print(json.dumps(log), flush=True)
    return dict(statusCode=code, headers={"content-type": "application/json", "cache-control": "no-store"},
                body=json.dumps(result, allow_nan=False))


def handler(event, context):
    http = event["requestContext"]["http"]
    if http["method"] == "GET" and http["path"] == "/":
        return dict(statusCode=200, headers={"content-type": "text/html; charset=utf-8",
                    "cache-control": "no-cache", "referrer-policy": "no-referrer",
                    "x-frame-options": "DENY", "x-content-type-options": "nosniff",
                    "content-security-policy": "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"},
                    body=Path(__file__).with_name("index.html").read_text(encoding="utf-8"))
    return handle(event, token_hash=os.environ.get("WRITE_TOKEN_SHA256"))
