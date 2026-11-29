"""Controller endpoint rekomendasi outfit."""
from ..middleware.auth import UserCtx
from ..schemas.wardrobe import RekomendasiReq
from ..services.recommender_service import generate_recommendations


async def handle_recommendations(user: UserCtx, req: RekomendasiReq) -> dict:
    return await generate_recommendations(user, req)
