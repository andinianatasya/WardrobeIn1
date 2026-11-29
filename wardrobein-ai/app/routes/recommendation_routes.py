from fastapi import APIRouter, Depends

from ..config.settings import settings
from ..controllers.recommendation_controller import handle_recommendations
from ..middleware.auth import UserCtx
from ..middleware.rate_limit import rate_limit_dependency
from ..schemas.wardrobe import RekomendasiReq, RekomendasiResp

router = APIRouter(prefix="/v1", tags=["recommendations"])
_recommend_limit = rate_limit_dependency(settings.rate_limit_recommend_per_min)


@router.post("/recommendations", response_model=RekomendasiResp)
async def recommendations(
    req: RekomendasiReq,
    user: UserCtx = Depends(_recommend_limit),
):
    """Rekomendasi outfit cerdas (undertone + kromatik HEX + gaya + rotasi + opsional LLM stylist)."""
    return await handle_recommendations(user, req)
