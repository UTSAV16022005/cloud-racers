from copy import deepcopy
import unittest
from unittest.mock import patch

from backend.providers import checked_plan
from optimization.scheduler import plan
from optimization.baseline import baseline
from scripts.fixtures import read


class Scheduler(unittest.TestCase):
    def setUp(self):
        self.state = dict(read("scenario"), at_min=0)

    def test_reproducible_and_pure(self):
        original = deepcopy(self.state)
        for method in [plan, baseline]:
            self.assertEqual(method(self.state), method(self.state))
        self.assertEqual(original, self.state)

    def test_empty_and_out_of_time(self):
        for method in [plan, baseline]:
            self.assertEqual(method(dict(self.state, fields=[]))["slots"], [])
            result = method(dict(self.state, at_min=180))
            self.assertEqual(len(result["deferred"]), 4)
            self.assertEqual(result["points"], 0)

    def test_tie_breakers_and_inclusive_deadline(self):
        a = self.state["fields"][0]
        b = dict(a, id="B")
        def winner(x, y):
            return plan(dict(self.state, fields=[y, x]))["slots"][0]["field_id"]
        self.assertEqual(winner(a, b), "A")
        self.assertEqual(winner(a, dict(b, misses=2)), "B")
        self.assertEqual(winner(dict(a, due_min=50), b), "B")
        self.assertEqual(winner(a, dict(b, priority=2, misses=9)), "A")

    def test_prefer_more_completed_for_equal_points(self):
        a = self.state["fields"][0]
        b = dict(a, id="B", priority=1, need_min=20)
        c = dict(a, id="C", priority=2, need_min=25)
        result = plan(dict(self.state, fields=[a, c, b]))
        self.assertEqual(result["completed"], 2)
        self.assertEqual(result["points"], 3)

    def test_limits(self):
        with self.assertRaises(ValueError):
            plan(dict(self.state, fields=self.state["fields"] * 2))
        for done in [-1, 46]:
            with self.assertRaises(ValueError):
                plan(dict(self.state, fields=[dict(self.state["fields"][0], done_min=done)]))

    def test_independent_checks(self):
        for change in [dict(start_min=44), dict(field_id="A"), dict(end_min=100)]:
            result = plan(self.state)
            result["slots"][1].update(change)
            with patch("backend.providers.plan", return_value=result):
                with self.assertRaises((ValueError, KeyError)):
                    checked_plan(self.state, True)
