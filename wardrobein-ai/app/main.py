from contextlib import asynccontextmanager

import httpx
from fastapi import Depends, FastAPI, File, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import db
from .auth import UserCtx, current_user
from .color_engine import analyze_image_color
from .config import ALLOWED_ORIGINS, MAX_IMAGE_BYTES
from .errors import ApiError
from .recommender import buat_rekomendasi
from .schemas import AnalyzeResp, RekomendasiReq, RekomendasiResp


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield
    await db.client.aclose()


app = FastAPI(title="WardrobeIn AI", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware, allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST"], allow_headers=["Authorization", "Content-Type"],
)


@app.exception_handler(ApiError)
async def _api_error(_, e: ApiError):
    return JSONResponse({"detail": e.detail}, status_code=e.status)


@app.exception_handler(httpx.HTTPError)
async def _jaringan(_, e: httpx.HTTPError):
    return JSONResponse({"detail": "Tidak dapat terhubung ke Supabase."}, status_code=502)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/v1/analyze-image", response_model=AnalyzeResp)
async def analyze_image(file: UploadFile = File(...), user: UserCtx = Depends(current_user)):
    """Deteksi warna dominan foto pakaian → hex + nama warna + kelompok (netral/hangat/dingin)."""
    if file.content_type not in ("image/jpeg", "image/png", "image/webp"):
        raise ApiError(415, "Format gambar harus JPEG, PNG, atau WebP.")
    data = await file.read(MAX_IMAGE_BYTES + 1)
    if len(data) > MAX_IMAGE_BYTES:
        raise ApiError(413, f"Ukuran foto melebihi {MAX_IMAGE_BYTES // 1024} KB.")
    try:
        return await run_in_threadpool(analyze_image_color, data)
    except Exception:
        raise ApiError(422, "Gambar tidak dapat dianalisis.")


@app.post("/v1/recommendations", response_model=RekomendasiResp)
async def recommendations(req: RekomendasiReq, user: UserCtx = Depends(current_user)):
    """Rekomendasi outfit dari isi lemari aktif milik pengguna yang sedang login."""
    return await buat_rekomendasi(user, req)
