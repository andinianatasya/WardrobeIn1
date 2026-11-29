import os
from dotenv import load_dotenv

load_dotenv()


def _wajib(nama: str) -> str:
    nilai = os.getenv(nama, "").strip()
    if not nilai:
        raise RuntimeError(f"Variabel lingkungan {nama} belum diisi (lihat .env.example).")
    return nilai


SUPABASE_URL = _wajib("SUPABASE_URL").rstrip("/")
SUPABASE_PUBLISHABLE_KEY = _wajib("SUPABASE_PUBLISHABLE_KEY")
ALLOWED_ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()]
MAX_IMAGE_BYTES = int(os.getenv("MAX_IMAGE_BYTES", str(2 * 1024 * 1024)))
