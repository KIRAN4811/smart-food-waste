"""Food / Product Management CRUD API routes (scoped per organization)."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Food, User
from app.schemas.food import FoodCreate, FoodOut, FoodUpdate
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/api/foods", tags=["Foods"])


@router.get("", response_model=list[FoodOut], summary="List food/product items for current organization")
def list_foods(
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Food).where(Food.organization_id == current_user.organization_id)
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(or_(Food.name.ilike(term), Food.description.ilike(term), Food.category.ilike(term)))
    if category and category.strip():
        stmt = stmt.where(func.lower(Food.category) == category.strip().lower())
    if status_filter and status_filter.strip():
        stmt = stmt.where(func.lower(Food.status) == status_filter.strip().lower())
    return db.scalars(stmt.order_by(Food.id.asc())).all()


@router.get("/{food_id}", response_model=FoodOut, summary="Get a single food/product item by ID")
def get_food(
    food_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    food = db.get(Food, food_id)
    if not food or food.organization_id != current_user.organization_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Food item with id={food_id} not found.")
    return food


@router.post("", response_model=FoodOut, status_code=status.HTTP_201_CREATED, summary="Create a new food/product item")
def create_food(
    payload: FoodCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalar(
        select(Food).where(
            Food.organization_id == current_user.organization_id,
            func.lower(Food.name) == payload.name.strip().lower(),
        )
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Item '{payload.name.strip()}' already exists in your organization.",
        )
    food = Food(
        organization_id=current_user.organization_id,
        name=payload.name.strip(),
        category=payload.category.strip(),
        price=round(payload.price, 2),
        description=payload.description.strip(),
        status=payload.status,
    )
    db.add(food)
    db.commit()
    db.refresh(food)
    return food


@router.put("/{food_id}", response_model=FoodOut, summary="Update an existing food/product item")
def update_food(
    food_id: int,
    payload: FoodUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    food = db.get(Food, food_id)
    if not food or food.organization_id != current_user.organization_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Food item with id={food_id} not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "name" in updates and updates["name"] is not None:
        cleaned_name = updates["name"].strip()
        dup = db.scalar(
            select(Food).where(
                Food.organization_id == current_user.organization_id,
                func.lower(Food.name) == cleaned_name.lower(),
                Food.id != food_id,
            )
        )
        if dup:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Another item named '{cleaned_name}' already exists in your organization.",
            )
        food.name = cleaned_name
    if "category" in updates and updates["category"] is not None:
        food.category = updates["category"].strip()
    if "price" in updates and updates["price"] is not None:
        food.price = round(updates["price"], 2)
    if "description" in updates and updates["description"] is not None:
        food.description = updates["description"].strip()
    if "status" in updates and updates["status"] is not None:
        food.status = updates["status"]

    db.commit()
    db.refresh(food)
    return food


@router.delete("/{food_id}", summary="Delete a food/product item")
def delete_food(
    food_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    food = db.get(Food, food_id)
    if not food or food.organization_id != current_user.organization_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Food item with id={food_id} not found.")
    name = food.name
    db.delete(food)
    db.commit()
    return {"message": f"Deleted item '{name}' (id={food_id})."}
