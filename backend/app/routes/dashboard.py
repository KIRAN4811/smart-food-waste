"""Overview Dashboard API routes (scoped to current user's organization)."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.schemas.dashboard import DashboardOut
from app.services.auth_service import get_current_user
from app.services.dashboard_service import build_dashboard_data

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("", response_model=DashboardOut, summary="Get dynamically calculated dashboard metrics")
def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return KPIs, charts, comparisons, activities, and alerts scoped to the user's organization."""
    return build_dashboard_data(db, current_user.organization_id)
