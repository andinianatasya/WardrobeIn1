"""Controller analisis gambar: validasi MIME, magic bytes, batas ukuran, dan eksekusi threadpool."""
from fastapi import UploadFile
from fastapi.concurrency import run_in_threadpool

from ..config.settings import settings
from ..middleware.errors import ApiError
from ..services.color_engine import analyze_image_color

ALLOWED_MIME = ("image/jpeg", "image/png", "image/webp")


def _has_valid_magic_bytes(data: bytes) -> bool:
    if len(data) < 12:
        return False
    is_jpeg = data.startswith(b"\xff\xd8\xff")
    is_png = data.startswith(b"\x89PNG\r\n\x1a\n")
    is_webp = data.startswith(b"RIFF") and data[8:12] == b"WEBP"
    return is_jpeg or is_png or is_webp


async def handle_analyze_image(file: UploadFile) -> dict:
    if file.content_type not in ALLOWED_MIME:
        raise ApiError(415, "Format gambar harus JPEG, PNG, atau WebP.")

    data = await file.read(settings.max_image_bytes + 1)
    if len(data) > settings.max_image_bytes:
        raise ApiError(413, f"Ukuran foto melebihi {settings.max_image_bytes // 1024} KB.")
    if not _has_valid_magic_bytes(data):
        raise ApiError(422, "Berkas bukan gambar JPEG, PNG, atau WebP yang valid.")

    try:
        return await run_in_threadpool(analyze_image_color, data)
    except Exception:
        raise ApiError(422, "Gambar tidak dapat dianalisis.")
