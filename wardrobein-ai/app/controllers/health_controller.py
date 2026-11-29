"""Controller untuk endpoint pemeriksaan kesehatan layanan."""
from ..config.settings import settings


async def get_health() -> dict:
    return {
        "status": "ok",
        "version": "2.0.0",
        "llm_provider": settings.llm_provider if settings.llm_api_key else "deterministic",
    }
