"""Galat aplikasi terpusat dan handler pengecualian FastAPI."""
import httpx
from fastapi import FastAPI
from fastapi.responses import JSONResponse


class ApiError(Exception):
    """Galat yang diubah menjadi respons JSON {"detail": ...} oleh exception handler."""

    def __init__(self, status: int, detail: str):
        super().__init__(detail)
        self.status = status
        self.detail = detail


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _handle_api_error(_, exc: ApiError):
        return JSONResponse({"detail": exc.detail}, status_code=exc.status)

    @app.exception_handler(httpx.HTTPError)
    async def _handle_network_error(_, __: httpx.HTTPError):
        return JSONResponse({"detail": "Tidak dapat terhubung ke Supabase."}, status_code=502)
