"""Historical Data CRUD and CSV Upload API routes (scoped per organization)."""

from datetime import date as DateType

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Food, HistoricalData, User
from app.schemas.historical_data import (
    CSVUploadResponse,
    HistoricalDataCreate,
    HistoricalDataOut,
    HistoricalDataUpdate,
)
from app.services.auth_service import get_current_user
from app.services.common import ensure_food_exists
from app.services.history_service import import_historical_csv

router = APIRouter(prefix="/api/history", tags=["Historical Data"])


def _serialize(record: HistoricalData) -> HistoricalDataOut:
    return HistoricalDataOut(
        id=record.id,
        date=record.date,
        food_id=record.food_id,
        food_name=record.food.name if record.food else None,
        day_of_week=record.date.strftime("%A"),
        meal_type=record.meal_type,
        quantity_prepared=record.quantity_prepared,
        quantity_sold=record.quantity_sold,
        customer_count=record.customer_count,
        food_cost=record.food_cost,
        leftover_quantity=record.leftover_quantity,
        waste_quantity=record.waste_quantity,
    )


@router.get("", response_model=list[HistoricalDataOut], summary="List historical records for current organization")
def list_history(
    food_id: int | None = Query(default=None, gt=0),
    meal_type: str | None = Query(default=None),
    start_date: DateType | None = Query(default=None),
    end_date: DateType | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(HistoricalData)
        .options(joinedload(HistoricalData.food))
        .where(HistoricalData.organization_id == current_user.organization_id)
    )
    if food_id is not None:
        stmt = stmt.where(HistoricalData.food_id == food_id)
    if meal_type and meal_type.strip():
        stmt = stmt.where(func.lower(HistoricalData.meal_type) == meal_type.strip().lower())
    if start_date:
        stmt = stmt.where(HistoricalData.date >= start_date)
    if end_date:
        stmt = stmt.where(HistoricalData.date <= end_date)
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.join(Food).where(or_(Food.name.ilike(term), HistoricalData.meal_type.ilike(term)))
    rows = db.scalars(stmt.order_by(HistoricalData.date.desc(), HistoricalData.id.desc())).all()
    return [_serialize(r) for r in rows]


@router.get("/{record_id}", response_model=HistoricalDataOut, summary="Get a single historical record")
def get_history_record(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.scalar(
        select(HistoricalData)
        .options(joinedload(HistoricalData.food))
        .where(HistoricalData.id == record_id, HistoricalData.organization_id == current_user.organization_id)
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Historical record with id={record_id} not found.",
        )
    return _serialize(record)


@router.post("", response_model=HistoricalDataOut, status_code=status.HTTP_201_CREATED, summary="Add a historical record manually")
def create_history_record(
    payload: HistoricalDataCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    food = ensure_food_exists(db, payload.food_id, current_user.organization_id)
    record = HistoricalData(
        organization_id=current_user.organization_id,
        date=payload.date,
        food_id=food.id,
        meal_type=payload.meal_type,
        quantity_prepared=round(payload.quantity_prepared, 2),
        quantity_sold=round(payload.quantity_sold, 2),
        customer_count=payload.customer_count,
        food_cost=round(payload.food_cost, 2),
        leftover_quantity=round(payload.leftover_quantity, 2),
        waste_quantity=round(payload.waste_quantity, 2),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return HistoricalDataOut(
        id=record.id,
        date=record.date,
        food_id=record.food_id,
        food_name=food.name,
        day_of_week=record.date.strftime("%A"),
        meal_type=record.meal_type,
        quantity_prepared=record.quantity_prepared,
        quantity_sold=record.quantity_sold,
        customer_count=record.customer_count,
        food_cost=record.food_cost,
        leftover_quantity=record.leftover_quantity,
        waste_quantity=record.waste_quantity,
    )


@router.post("/upload", response_model=CSVUploadResponse, summary="Upload historical data CSV file")
async def upload_history_csv(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please upload a valid .csv file.",
        )
    contents = await file.read()
    if not contents:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded CSV file is empty.",
        )
    return import_historical_csv(db, contents, current_user.organization_id)


@router.put("/{record_id}", response_model=HistoricalDataOut, summary="Update a historical record")
def update_history_record(
    record_id: int,
    payload: HistoricalDataUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.get(HistoricalData, record_id)
    if not record or record.organization_id != current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Historical record with id={record_id} not found.",
        )
    updates = payload.model_dump(exclude_unset=True)
    if "food_id" in updates and updates["food_id"] is not None:
        ensure_food_exists(db, updates["food_id"], current_user.organization_id)
        record.food_id = updates["food_id"]
    for field in (
        "date",
        "meal_type",
        "quantity_prepared",
        "quantity_sold",
        "customer_count",
        "food_cost",
        "leftover_quantity",
        "waste_quantity",
    ):
        if field in updates and updates[field] is not None:
            setattr(record, field, updates[field])

    db.commit()
    db.refresh(record)
    food = db.get(Food, record.food_id)
    return HistoricalDataOut(
        id=record.id,
        date=record.date,
        food_id=record.food_id,
        food_name=food.name if food else None,
        day_of_week=record.date.strftime("%A"),
        meal_type=record.meal_type,
        quantity_prepared=record.quantity_prepared,
        quantity_sold=record.quantity_sold,
        customer_count=record.customer_count,
        food_cost=record.food_cost,
        leftover_quantity=record.leftover_quantity,
        waste_quantity=record.waste_quantity,
    )


@router.delete("/{record_id}", summary="Delete a historical record")
def delete_history_record(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.get(HistoricalData, record_id)
    if not record or record.organization_id != current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Historical record with id={record_id} not found.",
        )
    db.delete(record)
    db.commit()
    return {"message": f"Deleted historical record id={record_id}."}
