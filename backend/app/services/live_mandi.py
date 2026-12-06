"""Retrieve published AGMARKNET observations from the India API mirror."""
from functools import lru_cache
from time import monotonic

import requests
from pydantic import BaseModel, ValidationError


class MandiObservation(BaseModel):
    date: str
    district: str
    market: str
    commodity: str
    variety: str
    grade: str
    min_price: float
    max_price: float
    modal_price: float


@lru_cache(maxsize=8)
def _fetch(state: str, refresh_window: int) -> list[MandiObservation]:
    response = requests.get(
        "https://api.dharun.dev/v1/mandi",
        params={"state": state, "limit": 1000},
        timeout=(3, 8),
    )
    response.raise_for_status()
    payload = response.json()
    records = payload.get("data") if isinstance(payload, dict) else None
    if not isinstance(records, list):
        raise ValueError("Unexpected mandi feed response.")
    prices = []
    for record in records:
        try:
            prices.append(MandiObservation.model_validate(record))
        except ValidationError:
            continue
    if records and not prices:
        raise ValueError("No valid observations in the mandi feed.")
    return prices


def latest_mandi_prices(state: str) -> list[MandiObservation]:
    return _fetch(state, int(monotonic() // 300))
