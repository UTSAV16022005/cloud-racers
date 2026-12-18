import base64
from concurrent.futures import ThreadPoolExecutor
from contextlib import redirect_stdout
from io import StringIO
import json
import os
from pathlib import Path
import tempfile
from threading import Barrier
import unittest
from unittest.mock import patch

from backend import api, providers
from backend.storage import SQLite, Dynamo
from scripts.fixtures import read, check


class Runs(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.store = SQLite(Path(folder.name) / "test.db")
        self.scenario = read("scenario")
        self.events = read("events")
        self.state = self.call("/runs", self.scenario, 201)
        self.path = "/runs/" + self.state["run_id"]

    def call(self, path, data=None, expected=200, token="test", encoded=False):
        body = data if isinstance(data, str) else json.dumps(data)
        if encoded:
            body = base64.b64encode(body.encode()).decode()
        request = dict(requestContext={"http": {"path": path, "method": "GET" if data is None else "POST"}},
                       headers={"Authorization": "Bearer " + token}, body=body, isBase64Encoded=encoded)
        result = api.handle(request, self.store, api.digest("test"))
        self.assertEqual(result["statusCode"], expected, result["body"])
        return json.loads(result["body"])

    def send(self, i, status=200, **kwargs):
        return self.call(self.path + "/events", dict(self.events[i], **kwargs), status)

    def advance(self, n):
        for i in range(n):
            self.state = self.send(i)
        return self.state

    def test_fixtures_and_comparison(self):
        check()
        self.assertEqual(self.state["metrics"]["optimised"], {"completed": 4, "points": 9})
        self.assertEqual([s["field_id"] for s in self.state["slots"]], list("ACDB"))
        self.advance(3)
        self.assertEqual(self.state, self.call(self.path))
        self.assertEqual(self.send(2), self.state)
        self.assertEqual(self.state["status"], "PAUSED")
        self.assertEqual(self.send(5, 409, expected_version=2)["current"], self.state)
        self.assertEqual(self.send(2, 409, at_min=46)["current"], self.state)
        revised = self.send(3)
        self.assertEqual(self.send(2), revised)
        self.assertEqual([s["field_id"] for s in revised["slots"]], list("ACD"))
        self.assertEqual([s["field_id"] for s in revised["baseline_slots"]], list("AB"))
        self.assertEqual(revised["metrics"]["optimised"], {"completed": 3, "points": 8})
        self.assertEqual(revised["metrics"]["baseline"], {"completed": 2, "points": 4})
        self.assertEqual(revised["deferred"][0]["reason"], "NO_TIME")
        self.send(5, 422, expected_version=5)
        approved = self.send(4)
        self.send(5, 422, field_id="B")
        ack = self.send(5)
        self.assertEqual(approved["fields"], ack["fields"])
        self.assertEqual(ack["acknowledgements"]["C"]["version"], 6)
        self.send(6)
        final = self.send(7)
        self.assertEqual(final["status"], "CLOSED")
        self.assertEqual(final["metrics"]["confirmed"], final["metrics"]["optimised"])

    def test_partial_turn(self):
        self.advance(2)
        self.send(1, event_id="partial", expected_version=3, field_id="C", done_min=15, at_min=60)
        self.send(2, at_min=60, expected_version=4)
        state = self.send(3, expected_version=5)
        self.assertEqual([(s["start_min"], s["end_min"]) for s in state["slots"]
                          if s["field_id"] == "C"], [(45, 60), (90, 105)])
        self.assertEqual(state["fields"][2]["done_min"], 15)
        self.assertTrue(all(s["end_min"] <= 60 or s["start_min"] >= 90 for s in state["slots"]))

    def test_review_and_reset(self):
        self.send(0)
        self.send(5, expected_version=2, at_min=0)
        paused = self.send(2, at_min=20)
        self.assertEqual(paused["acknowledgements"], {})
        self.assertEqual(paused["review"], ["A"])
        self.assertEqual(paused["slots"], [])
        self.send(3, 422, at_min=19)
        self.assertEqual(self.send(3, at_min=180)["status"], "CLOSED")

    def test_illegal_progress(self):
        self.send(1, 422, expected_version=1)
        self.send(0)
        for at, done in [(30, 45), (45, 46), (46, 45), (5, -1), (5, True)]:
            self.send(1, 422, at_min=at, done_min=done)
        self.send(1, 422, field_id="C", at_min=44, done_min=0)
        self.send(1, at_min=15, done_min=15)
        self.send(1, 422, at_min=16, done_min=12, expected_version=3, event_id="backwards")

    def test_no_op_ids_survive(self):
        self.send(0)
        first = self.send(5, expected_version=2, at_min=0)
        kwargs = dict(expected_version=3, at_min=0, event_id="another")
        self.assertEqual(self.send(5, **kwargs), first)
        self.send(5, 409, field_id="A", **kwargs)
        current = self.send(2)
        self.assertEqual(self.send(5, **kwargs), current)

    def test_bad_requests(self):
        self.call("/runs/bad", expected=404)
        self.call("/runs", self.scenario, 401, token="wrong")
        self.call(self.path + "/events", self.events[0], 401, token="")
        self.call("/runs", "{", 400)
        self.call("/runs", self.scenario, 201, encoded=True)
        for key, value in (("window_min", False), ("fields", []), ("start", "2026-12-17"),
                           ("fields", self.scenario["fields"] * 2), ("extra", True)):
            self.call("/runs", dict(self.scenario, **{key: value}), 422)
        f = self.scenario["fields"][0]
        for key, value in (("priority", 4), ("done_min", -1), ("done_min", 46),
                           ("need_min", 0), ("due_min", 181), ("misses", 0.5)):
            self.call("/runs", dict(self.scenario, fields=[dict(f, **{key: value})]), 422)

    def test_weather_and_planner(self):
        with patch.object(providers, "get_weather", side_effect=TimeoutError), \
             patch.object(providers, "plan", side_effect=lambda s: providers.reference(s, True)) as plan:
            response = self.call("/runs", dict(self.scenario, weather_mode="LIVE", location="Test"), 201)
            self.assertEqual(response["weather"]["status"], "UNAVAILABLE")
            self.assertEqual(plan.call_args.args[0]["weather"]["status"], "UNAVAILABLE")

    def race(self, same):
        barrier = Barrier(2)
        save = self.store.save

        def simultaneous(item, previous):
            barrier.wait(timeout=5)
            return save(item, previous)

        def submit(i):
            event = self.events[0] if i == 0 or same else dict(self.events[2], expected_version=1, at_min=0)
            return api.process(self.store, self.state["run_id"], event)

        with patch.object(self.store, "save", simultaneous), ThreadPoolExecutor(2) as pool:
            results = list(pool.map(submit, range(2)))
        self.assertEqual(sorted(r[0] for r in results), [200, 200 if same else 409])
        latest = self.call(self.path)
        self.assertEqual(latest["version"], 2)
        for _, result, _ in results:
            self.assertEqual(result.get("current", result), latest)

    def test_two_writers(self):
        self.race(False)

    def test_two_retries(self):
        self.race(True)

    def test_redacted_logs(self):
        buf = StringIO()
        with redirect_stdout(buf):
            self.send(0)
            self.send(0)
            self.send(2, 409, expected_version=1)
        logs = [json.loads(s) for s in buf.getvalue().splitlines()]
        self.assertEqual([l["outcome"] for l in logs], ["accepted", "replay", "version_conflict"])
        self.assertNotIn("Bearer", buf.getvalue())
        self.assertNotIn("fields", buf.getvalue())


class CloudAdapter(unittest.TestCase):
    def test_conditional_put_and_handler(self):
        try:
            import boto3
            from moto import mock_aws
        except ImportError:
            self.skipTest("Install requirements-dev.txt for the DynamoDB emulator")
        with mock_aws(), patch.dict(os.environ, AWS_DEFAULT_REGION="ap-south-1",
                                    WRITE_TOKEN_SHA256=api.digest("test"), RUNS_TABLE="runs"):
            api.cloud_store.cache_clear()
            self.addCleanup(api.cloud_store.cache_clear)
            table = boto3.resource("dynamodb").create_table(
                TableName="runs", BillingMode="PAY_PER_REQUEST",
                KeySchema=[{"AttributeName": "run_id", "KeyType": "HASH"}],
                AttributeDefinitions=[{"AttributeName": "run_id", "AttributeType": "S"}])
            request = dict(requestContext={"http": {"path": "/runs", "method": "POST"}},
                           headers={"authorization": "Bearer test"}, body=json.dumps(read("scenario")))
            response = api.handler(request, None)
            self.assertEqual(response["statusCode"], 201)
            key = json.loads(response["body"])["run_id"]
            store = Dynamo(table)
            stale = store.load(key)
            self.assertFalse(store.save(stale, None))
            for i, event in enumerate(read("events")):
                request["requestContext"]["http"]["path"] = "/runs/" + key + "/events"
                request["body"] = json.dumps(event)
                result = api.handler(request, None)
                self.assertEqual(result["statusCode"], 200)
                self.assertEqual(json.loads(result["body"])["version"], i + 2)
            stale["prior_version"] = 1
            self.assertFalse(store.save(stale, 1))
            self.assertEqual(store.load(key)["state"]["version"], 9)
            self.assertEqual(api.process(store, key, read("events")[2])[2], "replay")
            self.assertEqual(table.scan()["Count"], 1)
