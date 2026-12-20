"""One fixed forecast location. Never substitute mock readings for missing data."""
from datetime import datetime, timedelta, timezone
import json
import math
from pathlib import Path
from http.client import HTTPException
from urllib.request import urlopen

IST = timezone(timedelta(hours=5, minutes=30))
URL = ("https://api.open-meteo.com/v1/forecast?latitude=12.97&longitude=77.59"
       "&hourly=temperature_2m,dew_point_2m,wind_speed_10m&timezone=Asia%2FKolkata"
       "&temperature_unit=celsius&wind_speed_unit=kmh&forecast_days=7&past_days=1")
KEYS = {"temperature_2m": "°C", "dew_point_2m": "°C", "wind_speed_10m": "km/h"}
DEMO = json.loads(Path(__file__).with_name("demo.json").read_text(encoding="utf8"))


def get_weather(location, window):
    start = datetime.fromisoformat(window["start"]).astimezone(IST)
    target = start.replace(minute=0)
    if window["weather_mode"] == "DEMO":
        return dict(DEMO, location=location)
    now = datetime.now(IST)
    result = dict(status="UNAVAILABLE", location=location, source="Open-Meteo",
                  source_time=None, retrieved_at=now.isoformat(timespec="seconds"),
                  timezone="Asia/Kolkata", units=DEMO["units"])
    if location.casefold() != "bengaluru":
        return result
    try:
        with urlopen(URL, timeout=3) as response:
            data = json.loads(response.read(250000))
        if data["utc_offset_seconds"] != 19800 or any(
                data["hourly_units"][name] != unit for name, unit in KEYS.items()):
            return result
        hourly = data["hourly"]
        index = hourly["time"].index(target.strftime("%Y-%m-%dT%H:%M"))
        values = [hourly[name][index] for name in KEYS]
        if not all(type(v) in (float, int) and math.isfinite(v) for v in values):
            return result
        result.update(temp_c=values[0], dew_point_c=values[1], wind_kmh=values[2],
                      source_time=target.isoformat(),
                      status="STALE" if target + timedelta(hours=1) <= now else "LIVE")
    except (OSError, HTTPException, KeyError, TypeError, ValueError, IndexError, AttributeError, OverflowError):
        pass
    return result
