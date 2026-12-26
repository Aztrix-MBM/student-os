import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError
from app.config import settings
from app.routers import (
    health_router,
    auth_router,
    subjects_router,
    exams_router,
    tasks_router,
    syllabus_router,
    learning_router,
    today_router,
    retention_router,
    payments_router,
)


DEFAULT_INSECURE_SECRETS = [
    "student-os-super-secret-jwt-key-2026-phase-1",
    "secret",
    "changeme",
    "your-secret-key",
    "default_jwt_secret",
]


def validate_production_startup() -> None:
    """
    Enforces production startup security assertions:
    - If ENVIRONMENT/APP_ENV is production, refuses to start with default or short JWT_SECRET.
    - If ENVIRONMENT/APP_ENV is production, refuses to start if COOKIE_SECURE is False.
    """
    env = (settings.ENVIRONMENT or settings.APP_ENV).lower()
    if env == "production":
        if settings.JWT_SECRET in DEFAULT_INSECURE_SECRETS or len(settings.JWT_SECRET) < 32:
            raise RuntimeError(
                "Production startup aborted: JWT_SECRET must be at least 32 characters long and not use a default development value."
            )
        if not settings.COOKIE_SECURE:
            raise RuntimeError(
                "Production startup aborted: COOKIE_SECURE must be True in production environments to protect auth cookies."
            )


@asynccontextmanager
async def lifespan(app: FastAPI):
    validate_production_startup()
    yield


app = FastAPI(
    title="Student OS API",
    description="Exam Readiness & Daily Planner Micro-SaaS API for Engineering Students",
    version="0.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS Middleware configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_origin_regex=r"^https:\/\/.*\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Production Security Headers Middleware (Phase 10 Hardened)
@app.middleware("http")
async def security_headers_middleware(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=()"
    if settings.COOKIE_SECURE or (settings.ENVIRONMENT or settings.APP_ENV).lower() == "production":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response

@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(request: Request, exc: SQLAlchemyError):
    """Return CORS-compatible 503 JSON when database connection or schema fails."""
    logging.getLogger("uvicorn.error").error("Database error on %s: %s", request.url.path, exc)
    err_text = str(exc).lower()
    if "does not exist" in err_text or "no such table" in err_text:
        detail = "Database tables are not initialized yet. Please run 'alembic upgrade head' on the server."
    else:
        detail = "Database is temporarily unavailable (it may be paused or restarting). Please try again shortly."
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={"detail": detail},
    )


# Include Routers
app.include_router(health_router)
app.include_router(auth_router)
app.include_router(subjects_router)
app.include_router(exams_router)
app.include_router(tasks_router)
app.include_router(syllabus_router)
app.include_router(learning_router)
app.include_router(today_router)
app.include_router(retention_router)
app.include_router(payments_router)


@app.get("/")

def root_redirect():
    return {
        "message": "Welcome to Student OS API",
        "health": "/api/health",
        "docs": "/docs"
    }
