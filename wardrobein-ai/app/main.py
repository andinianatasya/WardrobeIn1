"""Entrypoint FastAPI WardrobeIn AI v2.0."""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config.settings import settings
from .middleware.errors import register_exception_handlers
from .repositories.supabase_repo import supabase_repo
from .routes import health_routes, image_routes, recommendation_routes


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield
    await supabase_repo.close()


def create_app() -> FastAPI:
    application = FastAPI(title="WardrobeIn AI", version="2.0.0", lifespan=lifespan)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Authorization", "Content-Type"],
    )
    register_exception_handlers(application)
    application.include_router(health_routes.router)
    application.include_router(image_routes.router)
    application.include_router(recommendation_routes.router)
    return application


app = create_app()
