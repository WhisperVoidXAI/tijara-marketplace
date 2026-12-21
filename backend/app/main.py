import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from . import __version__
from .config import get_settings
from .db import Base, SessionLocal, engine
from .routers import admin, auth, catalog, notifications, orders, vendor
from .seed import seed

log = logging.getLogger("tijara")


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)
    if get_settings().seed_demo_data:
        with SessionLocal() as db:
            if seed(db):
                log.info("Seeded the demo marketplace")
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="Tijara API",
        version=__version__,
        description="Multi-vendor marketplace: bilingual smart search with facets, recommendations, per-store "
        "carts and checkout with split fulfilment, commissions and payouts, fraud scoring, demand forecasting, "
        "review intelligence, a Seller Center, marketplace operations and live notifications over WebSocket.",
        lifespan=lifespan,
    )
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["x-request-id", "content-disposition"],
    )

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        request_id = request.headers.get("x-request-id", uuid.uuid4().hex[:12])
        start = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception:
            log.exception("Unhandled error on %s %s [%s]", request.method, request.url.path, request_id)
            response = JSONResponse({"detail": "Internal server error", "request_id": request_id}, status_code=500)
        response.headers["x-request-id"] = request_id
        response.headers["x-response-time-ms"] = f"{(time.perf_counter() - start) * 1000:.1f}"
        response.headers["x-content-type-options"] = "nosniff"
        return response

    for module in (auth, catalog, orders, vendor, admin, notifications):
        app.include_router(module.router)

    @app.get("/api/health", tags=["meta"])
    def health() -> dict:
        return {"status": "ok", "version": __version__}

    return app


app = create_app()
