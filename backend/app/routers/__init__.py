from fastapi import APIRouter

from app.routers.alerts import router as alerts_router
from app.routers.auth import router as auth_router
from app.routers.dashboard import router as dashboard_router
from app.routers.inventory import router as inventory_router
from app.routers.machines import router as machines_router
from app.routers.maintenance import router as maintenance_router
from app.routers.predictions import router as predictions_router
from app.routers.production import router as production_router
from app.routers.quality import router as quality_router
from app.routers.reports import router as reports_router
from app.routers.settings import router as settings_router

api_router = APIRouter()


@api_router.get("/health", tags=["System"])
def api_health() -> dict[str, str]:
    """Return API v1 readiness status."""
    return {"status": "healthy", "api": "v1"}


api_router.include_router(auth_router)
api_router.include_router(dashboard_router)
api_router.include_router(machines_router)
api_router.include_router(production_router)
api_router.include_router(maintenance_router)
api_router.include_router(inventory_router)
api_router.include_router(quality_router)
api_router.include_router(predictions_router)
api_router.include_router(alerts_router)
api_router.include_router(reports_router)
api_router.include_router(settings_router)
