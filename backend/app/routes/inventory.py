"""Inventory Management CRUD API routes (scoped per organization)."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Inventory, User
from app.schemas.inventory import InventoryCreate, InventoryOut, InventoryUpdate
from app.services.auth_service import get_current_user
from app.services.common import derive_stock_status

router = APIRouter(prefix="/api/inventory", tags=["Inventory"])


@router.get("", response_model=list[InventoryOut], summary="List inventory records for current organization")
def list_inventory(
    search: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    low_stock_only: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Inventory).where(Inventory.organization_id == current_user.organization_id)
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(Inventory.item_name.ilike(term) | Inventory.unit.ilike(term))
    if status_filter and status_filter.strip():
        stmt = stmt.where(func.lower(Inventory.stock_status) == status_filter.strip().lower())
    if low_stock_only:
        stmt = stmt.where(Inventory.stock_status.in_(["Low Stock", "Out of Stock", "Expired"]))
    return db.scalars(stmt.order_by(Inventory.expiry_date.asc(), Inventory.id.desc())).all()


@router.get("/{item_id}", response_model=InventoryOut, summary="Get a single inventory item")
def get_inventory_item(
    item_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.get(Inventory, item_id)
    if not item or item.organization_id != current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Inventory item with id={item_id} not found.",
        )
    return item


@router.post("", response_model=InventoryOut, status_code=status.HTTP_201_CREATED, summary="Add a new inventory record")
def create_inventory_item(
    payload: InventoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stock_status = derive_stock_status(payload.quantity, payload.expiry_date, payload.stock_status)
    item = Inventory(
        organization_id=current_user.organization_id,
        item_name=payload.item_name.strip(),
        quantity=round(payload.quantity, 2),
        unit=payload.unit.strip(),
        purchase_date=payload.purchase_date,
        expiry_date=payload.expiry_date,
        stock_status=stock_status,
        supplier_name=payload.supplier_name.strip() if payload.supplier_name else None,
        damaged_quantity=round(payload.damaged_quantity or 0.0, 2),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.put("/{item_id}", response_model=InventoryOut, summary="Update an inventory item")
def update_inventory_item(
    item_id: int,
    payload: InventoryUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.get(Inventory, item_id)
    if not item or item.organization_id != current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Inventory item with id={item_id} not found.",
        )
    updates = payload.model_dump(exclude_unset=True)

    new_purchase = updates.get("purchase_date") or item.purchase_date
    new_expiry = updates.get("expiry_date") or item.expiry_date
    if new_expiry < new_purchase:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="expiry_date cannot be earlier than purchase_date.",
        )

    if "item_name" in updates and updates["item_name"] is not None:
        item.item_name = updates["item_name"].strip()
    if "quantity" in updates and updates["quantity"] is not None:
        item.quantity = round(updates["quantity"], 2)
    if "unit" in updates and updates["unit"] is not None:
        item.unit = updates["unit"].strip()
    if "purchase_date" in updates and updates["purchase_date"] is not None:
        item.purchase_date = updates["purchase_date"]
    if "expiry_date" in updates and updates["expiry_date"] is not None:
        item.expiry_date = updates["expiry_date"]
    if "supplier_name" in updates:
        item.supplier_name = updates["supplier_name"].strip() if updates["supplier_name"] else None
    if "damaged_quantity" in updates and updates["damaged_quantity"] is not None:
        item.damaged_quantity = round(updates["damaged_quantity"], 2)

    if "stock_status" in updates and updates["stock_status"] is not None:
        item.stock_status = updates["stock_status"]
    elif "quantity" in updates or "expiry_date" in updates:
        item.stock_status = derive_stock_status(item.quantity, item.expiry_date)

    db.commit()
    db.refresh(item)
    return item


@router.delete("/{item_id}", summary="Delete an inventory item")
def delete_inventory_item(
    item_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.get(Inventory, item_id)
    if not item or item.organization_id != current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Inventory item with id={item_id} not found.",
        )
    name = item.item_name
    db.delete(item)
    db.commit()
    return {"message": f"Deleted inventory item '{name}' (id={item_id})."}
