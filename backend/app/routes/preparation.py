"""Food Preparation Management CRUD API routes (scoped per organization)."""

from datetime import date as DateType

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Food, Preparation, User
from app.schemas.preparation import PreparationCreate, PreparationOut, PreparationUpdate
from app.services.auth_service import get_current_user
from app.services.common import ensure_food_exists

router = APIRouter(prefix="/api/preparation", tags=["Preparation"])


def _serialize(record: Preparation) -> PreparationOut:
    return PreparationOut(
        id=record.id,
        food_id=record.food_id,
        food_name=record.food.name if record.food else None,
        date=record.date,
        quantity_prepared=record.quantity_prepared,
        meal_type=record.meal_type,
    )


@router.get("", response_model=list[PreparationOut], summary="List preparation records for current organization")
def list_preparations(
    food_id: int | None = Query(default=None, gt=0),
    meal_type: str | None = Query(default=None),
    start_date: DateType | None = Query(default=None),
    end_date: DateType | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(Preparation)
        .options(joinedload(Preparation.food))
        .where(Preparation.organization_id == current_user.organization_id)
    )
    if food_id is not None:
        stmt = stmt.where(Preparation.food_id == food_id)
    if meal_type and meal_type.strip():
        stmt = stmt.where(func.lower(Preparation.meal_type) == meal_type.strip().lower())
    if start_date:
        stmt = stmt.where(Preparation.date >= start_date)
    if end_date:
        stmt = stmt.where(Preparation.date <= end_date)
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.join(Food).where(Food.name.ilike(term) | Preparation.meal_type.ilike(term))
    rows = db.scalars(stmt.order_by(Preparation.date.desc(), Preparation.id.desc())).all()
    return [_serialize(r) for r in rows]


@router.get("/{record_id}", response_model=PreparationOut, summary="Get a single preparation record")
def get_preparation(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.scalar(
        select(Preparation)
        .options(joinedload(Preparation.food))
        .where(Preparation.id == record_id, Preparation.organization_id == current_user.organization_id)
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Preparation record with id={record_id} not found.",
        )
    return _serialize(record)


@router.post("", response_model=PreparationOut, status_code=status.HTTP_201_CREATED, summary="Record daily food preparation")
def create_preparation(
    payload: PreparationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    food = ensure_food_exists(db, payload.food_id, current_user.organization_id)
    record = Preparation(
        organization_id=current_user.organization_id,
        food_id=food.id,
        date=payload.date,
        quantity_prepared=round(payload.quantity_prepared, 2),
        meal_type=payload.meal_type,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return PreparationOut(
        id=record.id,
        food_id=record.food_id,
        food_name=food.name,
        date=record.date,
        quantity_prepared=record.quantity_prepared,
        meal_type=record.meal_type,
    )


@router.put("/{record_id}", response_model=PreparationOut, summary="Update a preparation record")
def update_preparation(
    record_id: int,
    payload: PreparationUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.get(Preparation, record_id)
    if not record or record.organization_id != current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Preparation record with id={record_id} not found.",
        )
    updates = payload.model_dump(exclude_unset=True)
    if "food_id" in updates and updates["food_id"] is not None:
        ensure_food_exists(db, updates["food_id"], current_user.organization_id)
        record.food_id = updates["food_id"]
    if "date" in updates and updates["date"] is not None:
        record.date = updates["date"]
    if "quantity_prepared" in updates and updates["quantity_prepared"] is not None:
        record.quantity_prepared = round(updates["quantity_prepared"], 2)
    if "meal_type" in updates and updates["meal_type"] is not None:
        record.meal_type = updates["meal_type"]

    db.commit()
    db.refresh(record)
    food = db.get(Food, record.food_id)
    return PreparationOut(
        id=record.id,
        food_id=record.food_id,
        food_name=food.name if food else None,
        date=record.date,
        quantity_prepared=record.quantity_prepared,
        meal_type=record.meal_type,
    )


@router.delete("/{record_id}", summary="Delete a preparation record")
def delete_preparation(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.get(Preparation, record_id)
    if not record or record.organization_id != current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Preparation record with id={record_id} not found.",
        )
    db.delete(record)
    db.commit()
    return {"message": f"Deleted preparation record id={record_id}."}
