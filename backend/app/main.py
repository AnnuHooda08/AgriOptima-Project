import os

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes import auth, health, crop, yield_pred, mandi, plan, loss, translation, voice, weather, narration

app = FastAPI(
    title="AgriOptima API",
    description="Unified Connected Machine Learning & Agricultural Decision Planning System",
    version="1.0.0",
)

# Allow the local frontend. Deployments can supply their own comma-separated URLs.
# Credentialed requests must use explicit origins instead of a wildcard.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        url.strip()
        for url in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174"
        ).split(",")
        if url.strip()
    ],
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:[0-9]+)?",
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routes with /api prefix
app.include_router(auth.router, prefix="/api", tags=["Accounts"])
app.include_router(health.router, prefix="/api", tags=["System Health"])
for feature, tag in (
    (weather, "Weather"),
    (translation, "Translation"),
    (voice, "Voice entry"),
    (narration, "Result narration"),
    (loss, "Post-Harvest Loss"),
    (crop, "Crop Suitability"),
    (yield_pred, "Crop Yield"),
    (mandi, "Mandi Analysis"),
    (plan, "Agricultural Planning"),
):
    app.include_router(feature.router, prefix="/api", tags=[tag], dependencies=[Depends(auth.require_account)])

if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
