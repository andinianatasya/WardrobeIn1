"""Konfigurasi terpusat layanan wardrobein-ai (memuat OS env -> wardrobein-ai/.env -> root .env)."""
import logging
import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

logger = logging.getLogger("wardrobein.config")

_CONFIG_DIR = Path(__file__).resolve().parent        # wardrobein-ai/app/config
_APP_DIR = _CONFIG_DIR.parent                        # wardrobein-ai/app
_SERVICE_ROOT = _APP_DIR.parent                      # wardrobein-ai
_PROJECT_ROOT = _SERVICE_ROOT.parent                 # WardrobeIn

# Prioritas: environment OS/Docker -> wardrobein-ai/.env -> root .env
load_dotenv(_SERVICE_ROOT / ".env")
load_dotenv(_PROJECT_ROOT / ".env")


def _required(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise RuntimeError(f"Variabel lingkungan {name} belum diisi (lihat .env.example).")
    return value


def _int_env(name: str, default: int, minimum: int = 1) -> int:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        parsed = int(raw)
        return max(minimum, parsed)
    except ValueError:
        logger.warning("Nilai %s=%r tidak valid, memakai bawaan %d.", name, raw, default)
        return default


def _float_env(name: str, default: float, minimum: float = 0.5) -> float:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        parsed = float(raw)
        return max(minimum, parsed)
    except ValueError:
        logger.warning("Nilai %s=%r tidak valid, memakai bawaan %.1f.", name, raw, default)
        return default


@dataclass(frozen=True)
class Settings:
    supabase_url: str
    supabase_publishable_key: str
    allowed_origins: list[str]
    max_image_bytes: int
    rate_limit_recommend_per_min: int
    rate_limit_analyze_per_min: int
    llm_provider: str
    llm_api_key: str
    llm_model: str
    llm_timeout_seconds: float


def load_settings() -> Settings:
    origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()]
    if not origins:
        logger.warning("ALLOWED_ORIGINS kosong — permintaan browser lintas-origin akan ditolak CORS.")

    provider = os.getenv("LLM_PROVIDER", "none").strip().lower() or "none"
    if provider not in ("none", "gemini", "openai"):
        logger.warning("LLM_PROVIDER=%r tidak dikenal; fallback ke 'none'.", provider)
        provider = "none"

    return Settings(
        supabase_url=_required("SUPABASE_URL").rstrip("/"),
        supabase_publishable_key=_required("SUPABASE_PUBLISHABLE_KEY"),
        allowed_origins=origins,
        max_image_bytes=_int_env("MAX_IMAGE_BYTES", 2 * 1024 * 1024),
        rate_limit_recommend_per_min=_int_env("RATE_LIMIT_RECOMMEND_PER_MIN", 20),
        rate_limit_analyze_per_min=_int_env("RATE_LIMIT_ANALYZE_PER_MIN", 15),
        llm_provider=provider,
        llm_api_key=os.getenv("LLM_API_KEY", "").strip(),
        llm_model=os.getenv("LLM_MODEL", "").strip(),
        llm_timeout_seconds=_float_env("LLM_TIMEOUT_SECONDS", 8.0),
    )


settings = load_settings()
