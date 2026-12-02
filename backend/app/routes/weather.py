from functools import lru_cache
import json
from pathlib import Path
from time import time
from typing import Literal

import requests
from fastapi import APIRouter, HTTPException, Query

router = APIRouter()
LOCATIONS = json.loads(Path(__file__).with_name("weather_locations.json").read_text())
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
CACHE_SECONDS = 600


@lru_cache(maxsize=96)
def district_forecast(latitude: float, longitude: float, cache_window: int):
    """Cache successful forecasts by location and ten-minute window."""
    response = requests.get(FORECAST_URL, params={
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,relative_humidity_2m,weather_code",
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_probability_max,rain_sum",
        "forecast_days": 3,
        "timezone": "Asia/Kolkata",
    }, timeout=8)
    response.raise_for_status()
    data = response.json()
    current = data["current"]
    daily = data["daily"]
    return {
        "temperature": current["temperature_2m"],
        "humidity": current["relative_humidity_2m"],
        "condition": current["weather_code"],
        "forecast": [
            {"high": high, "low": low, "rain_chance": chance, "rain_mm": rain}
            for high, low, chance, rain in zip(
                daily["temperature_2m_max"],
                daily["temperature_2m_min"],
                daily["precipitation_probability_max"],
                daily["rain_sum"],
                strict=True,
            )
        ],
    }


@router.get("/weather")
def get_weather(state: Literal["Haryana", "Punjab"], district: str = Query(max_length=40)):
    coordinates = LOCATIONS[state].get(district.strip().upper())
    if coordinates is None:
        raise HTTPException(404, "Weather coverage is unavailable for this district.")
    try:
        return district_forecast(*coordinates, int(time() / CACHE_SECONDS))
    except (requests.RequestException, KeyError, TypeError, ValueError) as error:
        raise HTTPException(503, "Weather is temporarily unavailable.") from error
