from datetime import datetime, timedelta
import io
import json
import unittest
from unittest.mock import patch

from intelligence import weather
from scripts.fixtures import read


class Forecast(unittest.TestCase):
    def setUp(self):
        self.target = datetime.now(weather.IST).replace(minute=0, second=0, microsecond=0) + timedelta(hours=2)
        self.window = {"start": self.target.isoformat(), "weather_mode": "LIVE", "window_min": 120}
        self.data = dict(utc_offset_seconds=19800, hourly_units=dict(weather.KEYS),
                         hourly=dict(time=["other", self.target.strftime("%Y-%m-%dT%H:%M")],
                                     temperature_2m=[0, 15], dew_point_2m=[2, 8], wind_speed_10m=[3, 7]))

    def request(self):
        with patch("intelligence.weather.urlopen", return_value=io.BytesIO(json.dumps(self.data).encode())):
            return weather.get_weather("Bengaluru", self.window)

    def test_live_exact_hour(self):
        forecast = self.request()
        self.assertEqual((forecast["temp_c"], forecast["status"]), (15, "LIVE"))

    def test_stale(self):
        old = self.target - timedelta(hours=6)
        self.window["start"] = old.isoformat()
        self.data["hourly"]["time"][1] = old.strftime("%Y-%m-%dT%H:%M")
        self.assertEqual(self.request()["status"], "STALE")

    def test_missing_and_invalid(self):
        for value in [None, "15", True, float("nan")]:
            self.data["hourly"]["temperature_2m"][1] = value
            self.assertNotIn("temp_c", self.request())
        self.data["hourly"]["temperature_2m"][1] = 15
        self.data["hourly_units"]["wind_speed_10m"] = "m/s"
        self.assertEqual(self.request()["status"], "UNAVAILABLE")
        self.data["hourly_units"] = weather.KEYS
        self.data["hourly"]["time"] = []
        self.assertEqual(self.request()["status"], "UNAVAILABLE")

    def test_offline(self):
        with patch("intelligence.weather.urlopen", side_effect=TimeoutError) as request:
            self.assertEqual(weather.get_weather("Demo", read("scenario"))["status"], "DEMO")
            request.assert_not_called()
            self.assertEqual(weather.get_weather("Bengaluru", self.window)["status"], "UNAVAILABLE")
            self.assertEqual(request.call_count, 1)
