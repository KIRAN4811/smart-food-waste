"""Food Waste Management CRUD and Summary API routes (scoped per organization)."""

from collections import defaultdict
from datetime import date as DateType, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Food, User, Waste
from app.schemas.waste import MostWastedItem, WasteCreate, WasteOut, WasteSummaryOut, WasteUpdate
from app.services.auth_service import get_current_user
from app.services.common import ensure_food_exists

router = APIRouter(prefix="/api/waste", tags=["Waste"])


def _serialize(record: Waste) -> WasteOut:
    return WasteOut(
        id=record.id,
        food_id=record.food_id,
        food_name=record.food.name if record.food else None,
        date=record.date,
        leftover_quantity=record.leftover_quantity,
        waste_quantity=record.waste_quantity,
        waste_reason=record.waste_reason,
    )


@router.get("/summary", response_model=WasteSummaryOut, summary="Get waste summary for current organization")
def get_waste_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(Waste)
        .options(joinedload(Waste.food))
        .where(Waste.organization_id == current_user.organization_id)
    ).all()
    today = DateType.today()
    week_start = today - timedelta(days=6)
    month_start = today.replace(day=1)

    total_waste = 0.0
    total_leftover = 0.0
    daily_waste = 0.0
    weekly_waste = 0.0
    monthly_waste = 0.0
    by_food: dict[int, dict[str, float | str]] = defaultdict(
        lambda: {"food_name": "", "total_leftover": 0.0, "total_waste": 0.0}
    )

    for w in rows:
        total_waste += w.waste_quantity
        total_leftover += w.leftover_quantity
        if w.date == today:
            daily_waste += w.waste_quantity
        if week_start <= w.date <= today:
            weekly_waste += w.waste_quantity
        if month_start <= w.date <= today:
            monthly_waste += w.waste_quantity
        by_food[w.food_id]["food_name"] = w.food.name if w.food else f"Food #{w.food_id}"
        by_food[w.food_id]["total_leftover"] = float(by_food[w.food_id]["total_leftover"]) + w.leftover_quantity
        by_food[w.food_id]["total_waste"] = float(by_food[w.food_id]["total_waste"]) + w.waste_quantity

    most_wasted = sorted(
        [
            MostWastedItem(
                food_id=fid,
                food_name=str(vals["food_name"]),
                total_leftover=round(float(vals["total_leftover"]), 2),
                total_waste=round(float(vals["total_waste"]), 2),
            )
            for fid, vals in by_food.items()
        ],
        key=lambda item: item.total_waste,
        reverse=True,
    )

    return WasteSummaryOut(
        total_waste=round(total_waste, 2),
        total_leftover=round(total_leftover, 2),
        daily_waste=round(daily_waste, 2),
        weekly_waste=round(weekly_waste, 2),
        monthly_waste=round(monthly_waste, 2),
        most_wasted_items=most_wasted,
    )


@router.get("", response_model=list[WasteOut], summary="List waste records for current organization")
def list_waste(
    food_id: int | None = Query(default=None, gt=0),
    start_date: DateType | None = Query(default=None),
    end_date: DateType | None = Query(default=None),
    reason: str | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(Waste)
        .options(joinedload(Waste.food))
        .where(Waste.organization_id == current_user.organization_id)
    )
    if food_id is not None:
        stmt = stmt.where(Waste.food_id == food_id)
    if start_date:
        stmt = stmt.where(Waste.date >= start_date)
    if end_date:
        stmt = stmt.where(Waste.date <= end_date)
    if reason and reason.strip():
        stmt = stmt.where(Waste.waste_reason.ilike(f"%{reason.strip()}%"))
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.join(Food).where(or_(Food.name.ilike(term), Waste.waste_reason.ilike(term)))
    rows = db.scalars(stmt.order_by(Waste.date.desc(), Waste.id.desc())).all()
    return [_serialize(r) for r in rows]


@router.get("/{record_id}", response_model=WasteOut, summary="Get a single waste record")
def get_waste(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.scalar(
        select(Waste)
        .options(joinedload(Waste.food))
        .where(Waste.id == record_id, Waste.organization_id == current_user.organization_id)
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Waste record with id={record_id} not found.",
        )
    return _serialize(record)


@router.post("", response_model=WasteOut, status_code=status.HTTP_201_CREATED, summary="Record leftover and discarded food")
def create_waste(
    payload: WasteCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    food = ensure_food_exists(db, payload.food_id, current_user.organization_id)
    record = Waste(
        organization_id=current_user.organization_id,
        food_id=food.id,
        date=payload.date,
        leftover_quantity=round(payload.leftover_quantity, 2),
        waste_quantity=round(payload.waste_quantity, 2),
        waste_reason=payload.waste_reason.strip(),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return WasteOut(
        id=record.id,
        food_id=record.food_id,
        food_name=food.name,
        date=record.date,
        leftover_quantity=record.leftover_quantity,
        waste_quantity=record.waste_quantity,
        waste_reason=record.waste_reason,
    )


@router.put("/{record_id}", response_model=WasteOut, summary="Update a waste record")
def update_waste(
    record_id: int,
    payload: WasteUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.get(Waste, record_id)
    if not record or record.organization_id != current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Waste record with id={record_id} not found.",
        )
    updates = payload.model_dump(exclude_unset=True)
    if "food_id" in updates and updates["food_id"] is not None:
        ensure_food_exists(db, updates["food_id"], current_user.organization_id)
        record.food_id = updates["food_id"]
    if "date" in updates and updates["date"] is not None:
        record.date = updates["date"]
    if "leftover_quantity" in updates and updates["leftover_quantity"] is not None:
        record.leftover_quantity = round(updates["leftover_quantity"], 2)
    if "waste_quantity" in updates and updates["waste_quantity"] is not None:
        record.waste_quantity = round(updates["waste_quantity"], 2)
    if "waste_reason" in updates and updates["waste_reason"] is not None:
        record.waste_reason = updates["waste_reason"].strip()

    db.commit()
    db.refresh(record)
    food = db.get(Food, record.food_id)
    return WasteOut(
        id=record.id,
        food_id=record.food_id,
        food_name=food.name if food else None,
        date=record.date,
        leftover_quantity=record.leftover_quantity,
        waste_quantity=record.waste_quantity,
        waste_reason=record.waste_reason,
    )


@router.delete("/{record_id}", summary="Delete a waste record")
def delete_waste(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.get(Waste, record_id)
    if not record or record.organization_id != current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Waste record with id={record_id} not found.",
        )
    db.delete(record)
    db.commit()
    return {"message": f"Deleted waste record id={record_id}."}
