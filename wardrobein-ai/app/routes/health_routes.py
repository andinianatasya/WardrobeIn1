from fastapi import APIRouter

from ..controllers.health_controller import get_health

router = APIRouter(tags=["health"])


@router.get("/health")
async def health():
    return await get_health()
