"""Forecast from the saved mandi model and the notebook's next-month features."""

from functools import lru_cache
from math import exp

import joblib
import pandas as pd

from app.core.config import BASE_DIR

WEBSITE_STATES = ["Haryana", "Punjab"]
NON_CROPS = {
    "Bull", "Butter", "Calf", "Cock", "Cow", "Duck", "Egg", "Fish", "Ghee",
    "Goat", "He Buffalo", "Hen", "Khoya", "Ox", "Pigs", "Ram", "She Buffalo",
    "She Goat", "Sheep", "Skin And Hide",
}


@lru_cache(maxsize=1)
def market_data():
    bundle = joblib.load(BASE_DIR / "backend/saved_models/market_prices.joblib")
    history = pd.read_csv(BASE_DIR / "results/mandi_prices/monthly_crop_prices.csv", parse_dates=["date"])
    return bundle, history


@lru_cache(maxsize=1)
def market_options():
    bundle, history = market_data()
    regional = history[history.state.isin(WEBSITE_STATES)]
    counts = regional.groupby(["crop", "state"]).size().unstack(fill_value=0)
    covered = counts.reindex(columns=WEBSITE_STATES, fill_value=0).ge(30).all(axis=1)
    available = set(bundle["next_rows"].crop)
    return {
        crop: WEBSITE_STATES
        for crop in counts.index[covered]
        if crop in available and crop not in NON_CROPS
    }


def predict_market(crop, state):
    bundle, history = market_data()
    if crop not in market_options():
        raise ValueError("This crop has insufficient model-ready training history.")

    forecast_rows = bundle["next_rows"]
    row = forecast_rows[(forecast_rows.crop == crop) & (forecast_rows.state == state)]
    if row.empty:
        raise ValueError("No recorded history for this crop and region.")

    # The previous price anchors the estimate. The model predicts its change.
    value = float(row.previous_price.iloc[0])
    weight = bundle.get("crop_weights", {}).get(crop, bundle["weight"])
    if bundle["model"] is not None and weight:
        log_change = float(bundle["model"].predict(row[bundle["features"]])[0])
        value *= exp(weight * log_change)

    records = history[(history.crop == crop) & (history.state == state)].sort_values("date")
    return {
        "crop": crop,
        "state": state,
        "predicted_price": round(value, 2),
        "unit": "Rs per quintal",
        "scope": "Next month after the available recorded history",
        "forecast_month": row.date.iloc[0].strftime("%Y-%m"),
        "history": [{"price": round(float(price), 2)} for price in records.price.tail(12)],
        "source": (
            "Estimate based on the last recorded AGMARKNET price."
            if not weight else
            "Model trained on recorded AGMARKNET commodity reports. This is a historical forecast, not a live quote."
        ),
    }
