import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from backend.api import handle
from backend.storage import SQLite
from backend.sessions import options
from backend import domain
from scripts.fixtures import read


class SessionTest(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.store = SQLite(Path(tmp.name) / "runs.db")
        self.path = "/sessions"
        self.keys = {}
        self.run = self.call(data=read("scenario"), status=201)
        self.keys = self.run.pop("keys")
        self.path += "/" + self.run["run_id"]
        self.events = read("events")

    def call(self, role="operator", path="", data=None, status=200, absolute=False):
        http = dict(method="POST" if data is not None else "GET",
                    path=path if absolute else self.path + path)
        auth = {"authorization": "Bearer " + self.keys.get(role, "unknown")} if role else {}
        response = handle(dict(requestContext=dict(http=http), headers=auth,
                               body=json.dumps(data)), self.store, None)
        self.assertEqual(response["statusCode"], status, response["body"][:100])
        return json.loads(response["body"])

    def send(self, n, role="operator", status=200, **change):
        return self.call(role, "/events", dict(self.events[n], **change), status)

    def test_private_and_scoped(self):
        self.call(None, status=401)
        self.call("invalid", status=403)
        self.call(path="/runs/" + self.run["run_id"], absolute=True, status=404)
        self.assertNotIn("keys", self.call())
        saved = json.dumps(self.store.load(self.run["run_id"]))
        self.assertFalse(any(secret in saved for secret in self.keys.values()))
        self.send(0, "C", 403)
        self.send(0)
        self.send(5, "B", 403)
        self.send(5, "operator", 403)
        self.call("A", "/options", status=403)
        own = self.call("C")
        self.assertNotIn("fields", own)
        self.assertEqual(own["slot"]["field_id"], "C")
        stale = self.send(5, "C", 409)
        self.assertEqual(stale["current"], own)
        self.assertNotIn("activity", stale["current"])

    def test_expiry(self):
        with patch("backend.sessions.time.time", return_value=self.run["expires_at"]):
            self.call("B", status=410)
            self.send(0, status=410)

    def test_replay_and_two_devices(self):
        self.assertIsNone(self.call("C")["slot"])
        for i in range(3):
            self.send(i)
        self.assertEqual(self.send(2)["version"], 4)
        self.assertIsNone(self.call("C")["slot"])
        plan = self.call(path="/options")
        self.assertEqual(len(self.call()["activity"]), 3)
        self.assertEqual(plan["ranges"][0]["first"], 46)
        self.assertEqual(plan["ranges"][-1]["until"], 180)
        row = next(row for row in plan["ranges"] if row["first"] <= 90 <= row["until"])
        self.assertEqual(row["plans"]["optimised"]["order"], ["C", "D"])
        self.assertEqual(row["plans"]["baseline"]["points"], 4)
        self.send(3)
        self.assertIsNone(self.call("C")["slot"])
        self.send(4)
        self.assertEqual(self.call("C")["slot"]["start_min"], 90)
        self.assertTrue(self.send(5, "C")["acknowledged"])
        self.assertEqual(self.send(5, "C")["version"], 7)
        self.assertEqual(self.call()["fields"][2]["done_min"], 0)
        self.send(6)
        self.assertEqual(self.send(7)["status"], "CLOSED")

    def test_no_clock_skips(self):
        self.send(0)
        self.send(1, status=422, done_min=14, at_min=20)
        self.send(1, status=422, field_id="C", done_min=30, at_min=75)
        self.send(5, "C", status=422, expected_version=2, at_min=10)
        self.send(1, done_min=15, at_min=15)
        paused = self.send(2, at_min=15)
        self.assertEqual(paused["slots"][0]["end_min"], 15)
        resumed = self.send(3, at_min=20)
        self.assertEqual(resumed["fields"][0]["done_min"], 15)
        self.assertIn("A", [d["field_id"] for d in resumed["deferred"]])

    def test_limits(self):
        for data in [dict(read("scenario"), weather_mode="LIVE", location="Bengaluru"),
                     dict(read("scenario"), window_min=360),dict(read("scenario"), fields=[])]:
            self.call(path="/sessions", absolute=True, data=data, status=422)

    def test_preview_matches_every_possible_restart(self):
        state = read("paused")
        covered = []
        for row in options(state)["ranges"]:
            for minute in range(row["first"], row["until"] + 1):
                live = read("paused")
                domain.apply(live, dict(self.events[3], at_min=minute))
                for name in ("optimised", "baseline"):
                    self.assertEqual(live["metrics"][name]["points"], row["plans"][name]["points"])
                covered.append(minute)
        self.assertEqual(covered, list(range(46, 181)))
