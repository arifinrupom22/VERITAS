"""VERITAS API entry point (Phase 04: connections, projects and evaluations)."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import __version__
from app.api.router import api_router
from app.connections.errors import ConfigValidationError
from app.core.config import get_settings


def configure_logging() -> None:
    """Keep third-party HTTP logs quiet so request URLs (with query secrets) are not logged."""
    logging.basicConfig(level=logging.INFO)
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging()

    app = FastAPI(
        title=settings.app_name,
        version=__version__,
        docs_url="/docs",
        redoc_url=None,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(ConfigValidationError)
    async def handle_config_validation(_request: Request, exc: ConfigValidationError):
        return JSONResponse(
            status_code=422,
            content={
                "detail": "The connection configuration is not valid.",
                "errors": exc.field_errors,
            },
        )

    @app.exception_handler(RequestValidationError)
    async def handle_request_validation(_request: Request, exc: RequestValidationError):
        errors: dict[str, str] = {}
        for item in exc.errors():
            location = [str(part) for part in item.get("loc", ()) if part not in ("body", "query")]
            field = ".".join(location) or "request"
            message = str(item.get("msg", "Invalid value."))
            if message.startswith("Value error, "):
                message = message.removeprefix("Value error, ")
            if field not in errors:
                errors[field] = message
        # Never echo input values back: they can contain API keys.
        return JSONResponse(
            status_code=422,
            content={"detail": "The request is not valid.", "errors": errors},
        )

    @app.get("/", tags=["meta"])
    def read_root() -> dict[str, str]:
        return {
            "name": settings.app_name,
            "version": __version__,
            "docs": "/docs",
            "health": settings.api_v1_prefix + "/health",
        }

    app.include_router(api_router, prefix=settings.api_v1_prefix)
    return app


app = create_app()
