"""Food Sales Management CRUD API routes (scoped per organization)."""

from datetime import date as DateType

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Food, Sales, User
from app.schemas.sales import SalesCreate, SalesOut, SalesUpdate
from app.services.auth_service import get_current_user
from app.services.common import ensure_food_exists

router = APIRouter(prefix="/api/sales", tags=["Sales"])


def _serialize(record: Sales) -> SalesOut:
    return SalesOut(
        id=record.id,
        food_id=record.food_id,
        food_name=record.food.name if record.food else None,
        food_price=record.food.price if record.food else None,
        date=record.date,
        quantity_sold=record.quantity_sold,
        customer_count=record.customer_count,
        total_amount=record.total_amount,
    )


@router.get("", response_model=list[SalesOut], summary="List sales records for current organization")
def list_sales(
    food_id: int | None = Query(default=None, gt=0),
    start_date: DateType | None = Query(default=None),
    end_date: DateType | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(Sales)
        .options(joinedload(Sales.food))
        .where(Sales.organization_id == current_user.organization_id)
    )
    if food_id is not None:
        stmt = stmt.where(Sales.food_id == food_id)
    if start_date:
        stmt = stmt.where(Sales.date >= start_date)
    if end_date:
        stmt = stmt.where(Sales.date <= end_date)
    if search and search.strip():
        stmt = stmt.join(Food).where(Food.name.ilike(f"%{search.strip()}%"))
    rows = db.scalars(stmt.order_by(Sales.date.desc(), Sales.id.desc())).all()
    return [_serialize(r) for r in rows]


@router.get("/{record_id}", response_model=SalesOut, summary="Get a single sales record")
def get_sale(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.scalar(
        select(Sales)
        .options(joinedload(Sales.food))
        .where(Sales.id == record_id, Sales.organization_id == current_user.organization_id)
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sales record with id={record_id} not found.",
        )
    return _serialize(record)


@router.post("", response_model=SalesOut, status_code=status.HTTP_201_CREATED, summary="Record daily food sales")
def create_sale(
    payload: SalesCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    food = ensure_food_exists(db, payload.food_id, current_user.organization_id)
    calculated_total = (
        round(payload.total_amount, 2)
        if payload.total_amount is not None
        else round(payload.quantity_sold * food.price, 2)
    )
    record = Sales(
        organization_id=current_user.organization_id,
        food_id=food.id,
        date=payload.date,
        quantity_sold=round(payload.quantity_sold, 2),
        customer_count=payload.customer_count,
        total_amount=calculated_total,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return SalesOut(
        id=record.id,
        food_id=record.food_id,
        food_name=food.name,
        food_price=food.price,
        date=record.date,
        quantity_sold=record.quantity_sold,
        customer_count=record.customer_count,
        total_amount=record.total_amount,
    )


@router.put("/{record_id}", response_model=SalesOut, summary="Update a sales record")
def update_sale(
    record_id: int,
    payload: SalesUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.get(Sales, record_id)
    if not record or record.organization_id != current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sales record with id={record_id} not found.",
        )
    updates = payload.model_dump(exclude_unset=True)
    food = ensure_food_exists(db, updates.get("food_id") or record.food_id, current_user.organization_id)

    if "food_id" in updates and updates["food_id"] is not None:
        record.food_id = food.id
    if "date" in updates and updates["date"] is not None:
        record.date = updates["date"]
    if "quantity_sold" in updates and updates["quantity_sold"] is not None:
        record.quantity_sold = round(updates["quantity_sold"], 2)
    if "customer_count" in updates and updates["customer_count"] is not None:
        record.customer_count = updates["customer_count"]

    if "total_amount" in updates and updates["total_amount"] is not None:
        record.total_amount = round(updates["total_amount"], 2)
    elif "quantity_sold" in updates or "food_id" in updates:
        record.total_amount = round(record.quantity_sold * food.price, 2)

    db.commit()
    db.refresh(record)
    return SalesOut(
        id=record.id,
        food_id=record.food_id,
        food_name=food.name,
        food_price=food.price,
        date=record.date,
        quantity_sold=record.quantity_sold,
        customer_count=record.customer_count,
        total_amount=record.total_amount,
    )


@router.delete("/{record_id}", summary="Delete a sales record")
def delete_sale(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.get(Sales, record_id)
    if not record or record.organization_id != current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sales record with id={record_id} not found.",
        )
    db.delete(record)
    db.commit()
    return {"message": f"Deleted sales record id={record_id}."}
