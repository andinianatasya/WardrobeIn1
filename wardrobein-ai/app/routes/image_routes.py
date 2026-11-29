from fastapi import APIRouter, Depends, File, UploadFile

from ..config.settings import settings
from ..controllers.image_controller import handle_analyze_image
from ..middleware.auth import UserCtx
from ..middleware.rate_limit import rate_limit_dependency
from ..schemas.wardrobe import AnalyzeResp

router = APIRouter(prefix="/v1", tags=["image"])
_analyze_limit = rate_limit_dependency(settings.rate_limit_analyze_per_min)


@router.post("/analyze-image", response_model=AnalyzeResp)
async def analyze_image(
    file: UploadFile = File(...),
    _: UserCtx = Depends(_analyze_limit),
):
    """Deteksi warna dominan foto pakaian -> hex + nama warna + kelompok (netral/hangat/dingin)."""
    return await handle_analyze_image(file)
