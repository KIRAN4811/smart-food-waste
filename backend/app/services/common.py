"""Shared helper functions used across route handlers and services."""

import csv
import io
from datetime import date as DateType

from fastapi import HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.models import Food


def ensure_food_exists(db: Session, food_id: int, organization_id: int) -> Food:
    """Return the Food row scoped to the caller's organization, or raise HTTP 404."""
    food = db.get(Food, food_id)
    if not food or food.organization_id != organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Food item with id={food_id} not found.",
        )
    return food


def derive_stock_status(quantity: float, expiry_date: DateType, explicit_status: str | None = None) -> str:
    """Use an explicit stock status when provided, otherwise derive it from quantity and expiry date."""
    if explicit_status:
        return explicit_status
    if expiry_date < DateType.today():
        return "Expired"
    if quantity == 0:
        return "Out of Stock"
    if quantity <= 10:
        return "Low Stock"
    return "In Stock"


def safe_waste_percentage(waste_quantity: float, prepared_quantity: float) -> float:
    """Calculate waste percentage safely without dividing by zero."""
    if prepared_quantity <= 0:
        return 0.0
    return round((waste_quantity / prepared_quantity) * 100, 2)


def csv_streaming_response(filename: str, fieldnames: list[str], rows: list[dict]) -> StreamingResponse:
    """Stream tabular dictionaries as a downloadable CSV file."""
    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=fieldnames)
    writer.writeheader()
    writer.writerows(rows)
    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
