"""Export FastAPI APIRouter modules."""

from app.routes import (
    auth,
    dashboard,
    demand,
    foods,
    history,
    inventory,
    portals,
    preparation,
    profile,
    reports,
    sales,
    waste,
)

__all__ = [
    "auth",
    "profile",
    "portals",
    "dashboard",
    "foods",
    "preparation",
    "sales",
    "waste",
    "inventory",
    "history",
    "reports",
    "demand",
]
