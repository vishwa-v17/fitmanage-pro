import os
from fastapi import FastAPI, Request, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session
from backend.app.config import settings
from backend.app.database import engine, Base, get_db
from backend.app.models import * # Import all models so Base knows about them
from backend.app.routers import (
    auth, members, plans, payments, dashboard, reminders, settings as settings_router,
    reports
)

# Ensure upload directory exists
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

# Create tables if not existing (Alembic is also provided for migrations)
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Evolution Gym & Fitness Pro — Permanent Gym Membership and Fee Management System API",
    docs_url=f"{settings.API_V1_PREFIX}/docs",
    redoc_url=f"{settings.API_V1_PREFIX}/redoc",
    openapi_url=f"{settings.API_V1_PREFIX}/openapi.json"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=r"^https:\/\/.*\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount local uploads for profile photos
if os.path.exists("uploads"):
    app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# Include Routers
app.include_router(auth.router, prefix=settings.API_V1_PREFIX)
app.include_router(members.router, prefix=settings.API_V1_PREFIX)
app.include_router(plans.router, prefix=settings.API_V1_PREFIX)
app.include_router(payments.router, prefix=settings.API_V1_PREFIX)
app.include_router(dashboard.router, prefix=settings.API_V1_PREFIX)
app.include_router(reminders.router, prefix=settings.API_V1_PREFIX)
app.include_router(settings_router.router, prefix=settings.API_V1_PREFIX)
app.include_router(reports.router, prefix=settings.API_V1_PREFIX)

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """
    Ensures that unexpected server errors always carry CORS headers
    and return actionable error details instead of a silent browser CORS block.
    """
    import traceback
    print(f"CRITICAL BACKEND ERROR: {traceback.format_exc()}")
    origin = request.headers.get("origin", "*")
    response = JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": f"Database / Server error: {str(exc)}"}
    )
    if origin:
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Credentials"] = "true"
        response.headers["Access-Control-Allow-Methods"] = "*"
        response.headers["Access-Control-Allow-Headers"] = "*"
    return response

@app.get("/")
def root():
    return {
        "app": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "online",
        "docs": f"{settings.API_V1_PREFIX}/docs"
    }

@app.get("/ping", include_in_schema=False)
@app.get(f"{settings.API_V1_PREFIX}/ping", include_in_schema=False)
def ping_keepalive():
    """
    Ultra-lightweight keep-alive endpoint.
    Does NOT touch the database — responds instantly so external monitors
    (UptimeRobot, cron-job.org, etc.) can prevent Render free-tier sleep
    without adding DB load.
    """
    return {"ok": True}

@app.get("/health")
@app.get(f"{settings.API_V1_PREFIX}/health")
def health_check(db: Session = Depends(get_db)):
    """Active health check endpoint for Render/deployment monitors."""
    try:
        db.execute(text("SELECT 1"))
        return {
            "status": "healthy",
            "database": "connected",
            "version": settings.VERSION,
            "storage": "cloudinary" if settings.CLOUDINARY_CLOUD_NAME else ("s3" if settings.PHOTO_STORAGE_BUCKET else "local")
        }
    except Exception as e:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "degraded", "database": "disconnected", "error": str(e)}
        )

if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("backend.app.main:app", host="0.0.0.0", port=port, reload=False)

