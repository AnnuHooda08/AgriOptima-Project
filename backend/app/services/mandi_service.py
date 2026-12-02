from functools import lru_cache

import pandas as pd
from app.core.config import DATASETS_DIR
from app.schemas.mandi import MandiAnalysisResponse

REFERENCE_PRICES = DATASETS_DIR / "mandi_latest_references.parquet"

CROP_FILES = {
    "Bajra": "Bajra(Pearl Millet-Cumbu)", "Barley": "Barley (Jau)",
    "Jowar": "Jowar(Sorghum)", "Sesamum": "Sesamum(SesameGingellyTil)",
    "Ginger": "Ginger(Green)", "Sannhamp": "Sunhemp",
    "Masoor": "Lentil (Masur)(Whole)", "Guar seed": "Guar Seed(Cluster Beans Seed)",
    "Horse-gram": "Kulthi(Horse Gram)",
    "Rice": "Paddy(Dhan)(Common)", "Arhar/Tur": "Arhar (Tur-Red Gram)(Whole)",
    "Peas & beans (Pulses)": "Peas(Dry)", "Gram": "Bengal Gram(Gram)(Whole)",
    "Moong(Green Gram)": "Green Gram (Moong)(Whole)", "Urad": "Black Gram (Urd Beans)(Whole)",
    "Rapeseed &Mustard": "Mustard", "Cotton(lint)": "Cotton", "Soyabean": "Soyabean",
}

@lru_cache(maxsize=1)
def reference_crop_names():
    names = pd.read_parquet(REFERENCE_PRICES, columns=["commodity"]).commodity.unique()
    return {name.casefold(): name for name in names}


@lru_cache(maxsize=64)
def dataset_prices(crop):
    # The compact archive retains the latest month for every exact region.
    aliases = {key.casefold(): value for key, value in CROP_FILES.items()}
    name = aliases.get(crop.casefold(), crop)
    source_name = reference_crop_names().get(name.casefold())
    if source_name is None:
        raise ValueError("No recorded market price is available for this crop.")
    return pd.read_parquet(
        REFERENCE_PRICES,
        columns=["State Name", "District Name", "date", "price"],
        filters=[("commodity", "==", source_name)],
    )


class MandiService:
    @staticmethod
    def get_mandi_analysis(crop, state="All", user_price_override=None, district=None):
        try:
            data = dataset_prices(crop)
        except ValueError:
            if user_price_override is None:
                raise
            return MandiAnalysisResponse(crop=crop, state=state or "All", selected_price_quintal=user_price_override,
                price_source="Farmer-entered local offer; historical dataset unavailable.", historical_min=user_price_override,
                historical_median=user_price_override, historical_max=user_price_override, date_range="", sample_size=0,
                is_user_override=True)
        scope = "national dataset"
        if state and state != "All":
            regional = data[data["State Name"].str.casefold().eq(state.casefold())]
            if not regional.empty:
                data, scope = regional, state
                if district:
                    local = data[data["District Name"].str.casefold().eq(district.casefold())]
                    if not local.empty:
                        data, scope = local, district + ", " + state
        # Latest available recorded month in the matched location, not a live quote.
        latest = data.date.max().to_period("M")
        recent = data[data.date.dt.to_period("M").eq(latest)]
        median = round(float(recent.price.median()), 2)
        source = f"Historical dataset: {scope}; median of {len(recent):,} reports from the latest available recorded month. Not live."
        if user_price_override is not None:
            source = "Farmer-entered local offer. " + source
        return MandiAnalysisResponse(crop=crop, state=state or "All", selected_price_quintal=user_price_override if user_price_override is not None else median,
            price_source=source, historical_min=float(recent.price.min()), historical_median=median,
            historical_max=float(recent.price.max()), date_range=str(latest), sample_size=len(recent),
            is_user_override=user_price_override is not None, market_scope=scope,
            forecast_price_quintal=None,
            forecast_note="")

mandi_service = MandiService()
