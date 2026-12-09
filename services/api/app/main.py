from fastapi import FastAPI

from app.api.v1.router import router as v1_router
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title="Limkokwing Smart Campus API",
    version="0.1.0",
    description=(
        "Campus navigation API. Current campus data is in local drawing metres "
        "and is unverified."
    ),
)
app.include_router(v1_router, prefix=settings.api_prefix)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
