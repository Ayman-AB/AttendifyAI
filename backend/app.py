from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import uvicorn

from config import get_settings
from models.database import db
from models.user import ensure_admin
from models.class_group import ClassGroup
from models.session import Session
from models.notification import Notification
from routes.students import router as students_router
from routes.attendance import router as attendance_router
from routes.professors import router as professors_router
from routes.auth import router as auth_router
from routes.classes import router as classes_router
from routes.dashboard import router as dashboard_router
from routes.justifications import router as justifications_router
from models.justification import Justification
from routes.notifications import router as notifications_router

settings = get_settings()

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifecycle manager for startup and shutdown"""
    # Startup
    print("🚀 Démarrage de l'application...")
    db.connect()
    if settings.admin_email and settings.admin_password:
        ensure_admin(settings.admin_email, settings.admin_password)
    else:
        print("⚠️ ADMIN_EMAIL ou ADMIN_PASSWORD non défini. Aucun administrateur initial configuré.")
    if settings.debug:
        try:
            from models.user import ensure_demo_professor
            ensure_demo_professor()
        except Exception as e:
            print(f"⚠️ Initialisation du professeur démo ignorée: {e}")
    ClassGroup.ensure_schema()
    Justification.ensure_schema()
    Session.ensure_schema()
    Notification.ensure_schema()
    yield
    # Shutdown
    print("🛑 Arrêt de l'application...")
    db.disconnect()

# Create FastAPI app
app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="API de reconnaissance faciale pour la gestion des présences",
    lifespan=lifespan
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth_router)
app.include_router(students_router)
app.include_router(attendance_router)
app.include_router(professors_router)
app.include_router(classes_router)
app.include_router(dashboard_router)
app.include_router(justifications_router)
app.include_router(notifications_router)

# Root endpoint
@app.get("/")
async def root():
    """Point d'entrée principal"""
    return {
        "app": settings.app_name,
        "version": settings.app_version,
        "endpoints": {
            "health": "/api/health",
            "students": "/api/students/",
            "attendance": "/api/attendance",
            "professors": "/api/professors",
            "classes": "/api/classes",
            "dashboard": "/api/dashboard/stats",
            "docs": "/docs",
            "redoc": "/redoc"
        }
    }

# Health check
@app.get("/api/health")
async def health():
    """Vérification de l'état de l'API"""
    return {"status": "ok", "message": "API Backend Running"}

# Error handlers
@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"success": False, "message": exc.detail}
    )

@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"success": False, "message": "Erreur interne serveur"}
    )

if __name__ == "__main__":
    uvicorn.run(
        "app:app",
        host="0.0.0.0",
        port=5000,
        reload=settings.debug
    )
