"""Restaurant portal APIs: dashboard, dataset menu sync, orders, ingredients, and kitchen prep.

All endpoints enforce `require_portal("restaurant")` so records are strictly isolated
to the authenticated restaurant organization (never trusting client-supplied business_id).
"""

from __future__ import annotations

from collections import defaultdict
from datetime import date as DateType
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.datasets.dataset_loader import load_sector_dataframe
from app.ml.model_manager import predict_demand_for_item
from app.models import (
    CustomerOrder,
    DemandPrediction,
    Food,
    Ingredient,
    IngredientMovement,
    KitchenPreparation,
    OrderItem,
    Sales,
    User,
    Waste,
)
from app.services.auth_service import require_portal
from app.services.dashboard_service import build_dashboard_data

router = APIRouter(prefix="/api/restaurant", tags=["Restaurant Portal"])

# Exact 24 items verified from datasets/restaurant/data/restaurant.csv
RESTAURANT_DATASET_MENU: list[dict[str, object]] = [
    {"name": "Burger", "category": "Snacks", "price": 140.0},
    {"name": "Butter Naan", "category": "Dinner", "price": 55.0},
    {"name": "Buttermilk", "category": "Beverages", "price": 35.0},
    {"name": "Chicken Biryani", "category": "Lunch", "price": 260.0},
    {"name": "Chicken Curry", "category": "Lunch", "price": 220.0},
    {"name": "Chicken Fried Rice", "category": "Dinner", "price": 210.0},
    {"name": "Coffee", "category": "Beverages", "price": 45.0},
    {"name": "Dosa", "category": "Breakfast", "price": 90.0},
    {"name": "French Fries", "category": "Snacks", "price": 110.0},
    {"name": "Fresh Lime Juice", "category": "Beverages", "price": 50.0},
    {"name": "Fried Rice", "category": "Lunch", "price": 180.0},
    {"name": "Idli", "category": "Breakfast", "price": 60.0},
    {"name": "Paneer Butter Masala", "category": "Lunch", "price": 240.0},
    {"name": "Paneer Curry", "category": "Dinner", "price": 220.0},
    {"name": "Paratha", "category": "Breakfast", "price": 75.0},
    {"name": "Pizza", "category": "Snacks", "price": 280.0},
    {"name": "Poori", "category": "Breakfast", "price": 80.0},
    {"name": "Roti", "category": "Dinner", "price": 30.0},
    {"name": "Samosa", "category": "Snacks", "price": 40.0},
    {"name": "Sandwich", "category": "Snacks", "price": 120.0},
    {"name": "Tea", "category": "Beverages", "price": 30.0},
    {"name": "Upma", "category": "Breakfast", "price": 65.0},
    {"name": "Veg Biryani", "category": "Lunch", "price": 200.0},
    {"name": "Veg Meals", "category": "Lunch", "price": 160.0},
]

_RESTAURANT_DS_CACHE: dict[str, object] | None = None


def _get_restaurant_dataset_info() -> dict[str, object]:
    global _RESTAURANT_DS_CACHE
    if _RESTAURANT_DS_CACHE is not None:
        return _RESTAURANT_DS_CACHE
    df = load_sector_dataframe("restaurant")
    unique_items = sorted(str(x) for x in df["Food_Item"].dropna().unique().tolist())
    _RESTAURANT_DS_CACHE = {
        "source_file": "datasets/restaurant/data/restaurant.csv",
        "total_records": int(len(df)),
        "unique_items_count": len(unique_items),
        "unique_items": unique_items,
        "date_min": str(df["Date"].min().date()),
        "date_max": str(df["Date"].max().date()),
        "columns": list(df.columns),
    }
    return _RESTAURANT_DS_CACHE


class OrderLineInput(BaseModel):
    food_id: int = Field(..., gt=0)
    quantity: int = Field(..., gt=0, le=500)


class CreateOrderRequest(BaseModel):
    customer_name: str = Field(default="Walk-in Guest", min_length=1, max_length=120)
    customer_phone: str | None = Field(default=None, max_length=40)
    channel: Literal["Dine-In", "Takeaway", "Delivery"] = "Dine-In"
    order_date: DateType = Field(default_factory=DateType.today)
    order_status: Literal["Pending", "Preparing", "Ready", "Served", "Completed"] = "Pending"
    items: list[OrderLineInput] = Field(..., min_length=1, max_length=50)


class UpdateOrderStatusRequest(BaseModel):
    order_status: Literal["Pending", "Preparing", "Ready", "Served", "Completed", "Cancelled"]


class IngredientCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    unit: str = Field(default="kg", min_length=1, max_length=30)
    available_quantity: float = Field(..., ge=0)
    minimum_stock_level: float = Field(default=5.0, ge=0)


class IngredientUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    unit: str | None = Field(default=None, min_length=1, max_length=30)
    available_quantity: float | None = Field(default=None, ge=0)
    minimum_stock_level: float | None = Field(default=None, ge=0)


class IngredientMovementRequest(BaseModel):
    movement_type: Literal["received", "used"]
    quantity: float = Field(..., gt=0)
    note: str = Field(default="", max_length=200)


class KitchenFromPredictionRequest(BaseModel):
    item_names: list[str] = Field(..., min_length=1, max_length=30)
    prediction_date: DateType = Field(default_factory=DateType.today)
    estimated_customers: int = Field(..., gt=0, le=50000)
    meal_type: Literal["Breakfast", "Lunch", "Snacks", "Dinner"] = "Lunch"


class UpdateKitchenStatusRequest(BaseModel):
    status: Literal["Planned", "Preparing", "Ready", "Completed"]


def _serialize_order(order: CustomerOrder) -> dict[str, object]:
    return {
        "id": order.id,
        "customer_name": order.customer_name,
        "customer_phone": order.customer_phone,
        "channel": order.channel,
        "order_date": str(order.order_date),
        "order_status": order.order_status,
        "total_amount": round(order.total_amount, 2),
        "synced_to_sales": order.synced_to_sales,
        "created_at": order.created_at.isoformat() if order.created_at else None,
        "items": [
            {
                "id": it.id,
                "food_id": it.food_id,
                "item_name": it.item_name,
                "quantity": it.quantity,
                "unit_price": round(it.unit_price, 2),
                "subtotal": round(it.subtotal, 2),
            }
            for it in order.items
        ],
    }


def _sync_order_to_sales(db: Session, order: CustomerOrder) -> None:
    """Record a completed/served order into Sales exactly ONCE (no double-counting)."""
    if order.synced_to_sales:
        return
    for it in order.items:
        db.add(
            Sales(
                organization_id=order.organization_id,
                food_id=it.food_id,
                date=order.order_date,
                quantity_sold=float(it.quantity),
                customer_count=1,
                total_amount=round(it.subtotal, 2),
            )
        )
    order.synced_to_sales = True


def _serialize_ingredient(ing: Ingredient) -> dict[str, object]:
    if ing.available_quantity <= 0:
        stock_status = "Out of Stock"
    elif ing.available_quantity <= ing.minimum_stock_level:
        stock_status = "Low Stock"
    else:
        stock_status = "In Stock"
    return {
        "id": ing.id,
        "name": ing.name,
        "unit": ing.unit,
        "available_quantity": round(ing.available_quantity, 2),
        "minimum_stock_level": round(ing.minimum_stock_level, 2),
        "stock_status": stock_status,
        "is_low_stock": stock_status != "In Stock",
        "updated_at": ing.updated_at.isoformat() if ing.updated_at else None,
    }


@router.get("/dataset/summary", summary="Inspect the actual Restaurant CSV dataset")
def get_restaurant_dataset_summary(
    _current_user: User = Depends(require_portal("restaurant")),
):
    return _get_restaurant_dataset_info()


@router.post("/menu/seed-dataset", summary="Seed any missing items from the exact 24 Restaurant dataset menu")
def seed_restaurant_menu_items(
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    org_id = current_user.organization_id
    existing_names = {
        name.strip().lower()
        for name in db.scalars(select(Food.name).where(Food.organization_id == org_id)).all()
    }
    added: list[str] = []
    for entry in RESTAURANT_DATASET_MENU:
        name = str(entry["name"])
        if name.lower() not in existing_names:
            db.add(
                Food(
                    organization_id=org_id,
                    name=name,
                    category=str(entry["category"]),
                    price=float(entry["price"]),
                    description="Synced from verified Restaurant historical dataset.",
                    status="Available",
                )
            )
            added.append(name)
    if added:
        db.commit()
    total_menu = db.scalar(select(func.count(Food.id)).where(Food.organization_id == org_id)) or 0
    return {
        "added_count": len(added),
        "added_items": added,
        "total_menu_items": int(total_menu),
    }


@router.get("/dashboard", summary="Complete live Restaurant dashboard KPIs and charts")
def get_restaurant_dashboard(
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    org_id = current_user.organization_id
    base = build_dashboard_data(db, org_id)

    total_menu_items = db.scalar(select(func.count(Food.id)).where(Food.organization_id == org_id)) or 0
    orders = db.scalars(
        select(CustomerOrder)
        .options(joinedload(CustomerOrder.items))
        .where(CustomerOrder.organization_id == org_id)
    ).unique().all()

    active_orders = [o for o in orders if o.order_status != "Cancelled"]
    status_counts: dict[str, int] = defaultdict(int)
    for o in orders:
        status_counts[o.order_status] += 1

    # Revenue strictly avoids double-counting: synced orders are already inside `sales`
    unsynced_order_rev = sum(o.total_amount for o in active_orders if not o.synced_to_sales)
    total_revenue = round(base.total_sales_amount + unsynced_order_rev, 2)

    sales_rows = db.scalars(
        select(Sales).options(joinedload(Sales.food)).where(Sales.organization_id == org_id)
    ).all()

    dish_map: dict[str, dict[str, float]] = defaultdict(lambda: {"quantity_sold": 0.0, "revenue": 0.0})
    for s in sales_rows:
        name = s.food.name if s.food else f"Dish #{s.food_id}"
        dish_map[name]["quantity_sold"] += s.quantity_sold
        dish_map[name]["revenue"] += s.total_amount
    for o in active_orders:
        if not o.synced_to_sales:
            for it in o.items:
                dish_map[it.item_name]["quantity_sold"] += it.quantity
                dish_map[it.item_name]["revenue"] += it.subtotal

    best_selling = sorted(
        [
            {
                "dish_name": name,
                "quantity_sold": round(v["quantity_sold"], 2),
                "revenue": round(v["revenue"], 2),
            }
            for name, v in dish_map.items()
        ],
        key=lambda x: x["quantity_sold"],
        reverse=True,
    )[:6]

    # Latest kitchen prep / demand predictions
    latest_preps = db.scalars(
        select(KitchenPreparation)
        .where(KitchenPreparation.organization_id == org_id)
        .order_by(KitchenPreparation.id.desc())
        .limit(20)
    ).all()
    latest_dps = db.scalars(
        select(DemandPrediction)
        .where(DemandPrediction.organization_id == org_id)
        .order_by(DemandPrediction.id.desc())
        .limit(20)
    ).all()

    if latest_preps:
        estimated_customers = latest_preps[0].estimated_customers
        predicted_demand_total = sum(p.predicted_demand for p in latest_preps)
        recommended_prep_total = sum(p.recommended_preparation for p in latest_preps)
    elif latest_dps:
        estimated_customers = latest_dps[0].expected_people
        predicted_demand_total = int(round(sum(p.base_plates for p in latest_dps)))
        recommended_prep_total = sum(p.recommended_plates for p in latest_dps)
    else:
        estimated_customers = 0
        predicted_demand_total = 0
        recommended_prep_total = 0

    ingredients = db.scalars(
        select(Ingredient).where(Ingredient.organization_id == org_id).order_by(Ingredient.name.asc())
    ).all()
    serialized_ing = [_serialize_ingredient(i) for i in ingredients]
    stock_alerts = [i for i in serialized_ing if i["is_low_stock"]]

    # Actual food waste trend directly from waste table
    waste_rows = db.scalars(
        select(Waste).where(Waste.organization_id == org_id).order_by(Waste.date.asc())
    ).all()
    waste_by_date: dict[str, dict[str, float]] = defaultdict(lambda: {"leftover": 0.0, "discarded": 0.0})
    for w in waste_rows:
        dk = str(w.date)
        waste_by_date[dk]["leftover"] += w.leftover_quantity
        waste_by_date[dk]["discarded"] += w.waste_quantity
    waste_trend = [
        {"date": dk, "leftover": round(v["leftover"], 2), "discarded": round(v["discarded"], 2)}
        for dk, v in sorted(waste_by_date.items())[-14:]
    ]

    ds_info = _get_restaurant_dataset_info()

    return {
        "portal": "restaurant",
        "organization_name": current_user.organization_name,
        "dataset_records": ds_info["total_records"],
        "dataset_items_count": ds_info["unique_items_count"],
        "total_orders": len(active_orders),
        "total_sales_entries": len(sales_rows),
        "total_customers": base.total_customers,
        "total_revenue": total_revenue,
        "total_menu_items": int(total_menu_items),
        "estimated_customers": estimated_customers,
        "predicted_demand": predicted_demand_total,
        "recommended_preparation": recommended_prep_total,
        "actual_food_waste": round(base.total_food_wasted, 2),
        "food_prepared": round(base.total_food_prepared, 2),
        "food_sold": round(base.total_food_sold, 2),
        "food_waste_percentage": base.food_waste_percentage,
        "low_stock_alerts_count": len(stock_alerts),
        "ingredient_stock_alerts": stock_alerts[:6],
        "ingredients_preview": serialized_ing[:6],
        "best_selling_dishes": best_selling,
        "daily_sales_chart": [
            {"date": str(p.date), "quantity_sold": p.quantity_sold, "total_amount": p.total_amount}
            for p in base.daily_sales_chart
        ],
        "waste_trend": waste_trend,
        "waste_analysis": [
            {"food_name": p.food_name, "waste_quantity": p.waste_quantity}
            for p in base.food_waste_comparison
        ],
        "order_status_breakdown": dict(status_counts),
    }


# ---------------------------------------------------------------------------
# Customer Orders (Multi-item, server-calculated totals, single Sales sync)
# ---------------------------------------------------------------------------
@router.get("/orders", summary="List restaurant customer orders")
def list_orders(
    status_filter: str | None = Query(default=None, alias="status"),
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    stmt = (
        select(CustomerOrder)
        .options(joinedload(CustomerOrder.items))
        .where(CustomerOrder.organization_id == current_user.organization_id)
        .order_by(CustomerOrder.id.desc())
    )
    if status_filter and status_filter.strip():
        stmt = stmt.where(func.lower(CustomerOrder.order_status) == status_filter.strip().lower())
    orders = db.scalars(stmt).unique().all()
    return [_serialize_order(o) for o in orders]


@router.post("/orders", status_code=status.HTTP_201_CREATED, summary="Create a multi-item customer order")
def create_order(
    payload: CreateOrderRequest,
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    org_id = current_user.organization_id
    food_ids = list({line.food_id for line in payload.items})
    foods = db.scalars(
        select(Food).where(Food.organization_id == org_id, Food.id.in_(food_ids))
    ).all()
    food_map = {f.id: f for f in foods}

    order_items: list[OrderItem] = []
    total = 0.0
    for line in payload.items:
        food = food_map.get(line.food_id)
        if food is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Menu item id={line.food_id} not found for this restaurant.",
            )
        subtotal = round(float(food.price) * line.quantity, 2)
        total += subtotal
        order_items.append(
            OrderItem(
                food_id=food.id,
                item_name=food.name,
                quantity=line.quantity,
                unit_price=float(food.price),
                subtotal=subtotal,
            )
        )

    order = CustomerOrder(
        organization_id=org_id,
        customer_name=payload.customer_name.strip(),
        customer_phone=(payload.customer_phone or "").strip() or None,
        channel=payload.channel,
        order_date=payload.order_date,
        order_status=payload.order_status,
        total_amount=round(total, 2),
        synced_to_sales=False,
        items=order_items,
    )
    db.add(order)
    db.flush()

    if order.order_status in ("Served", "Completed"):
        _sync_order_to_sales(db, order)

    db.commit()
    db.refresh(order)
    return _serialize_order(order)


@router.put("/orders/{order_id}/status", summary="Update order status (syncs to Sales once when Served/Completed)")
def update_order_status(
    order_id: int,
    payload: UpdateOrderStatusRequest,
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    order = db.scalar(
        select(CustomerOrder)
        .options(joinedload(CustomerOrder.items))
        .where(
            CustomerOrder.id == order_id,
            CustomerOrder.organization_id == current_user.organization_id,
        )
    )
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    order.order_status = payload.order_status
    if order.order_status in ("Served", "Completed"):
        _sync_order_to_sales(db, order)

    db.commit()
    db.refresh(order)
    return _serialize_order(order)


@router.delete("/orders/{order_id}", summary="Delete a customer order")
def delete_order(
    order_id: int,
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    order = db.get(CustomerOrder, order_id)
    if not order or order.organization_id != current_user.organization_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    db.delete(order)
    db.commit()
    return {"message": f"Deleted order #{order_id}."}


# ---------------------------------------------------------------------------
# Ingredient Inventory (Stock received, usage tracking, low-stock alerts)
# ---------------------------------------------------------------------------
@router.get("/ingredients", summary="List restaurant ingredients and low-stock status")
def list_ingredients(
    low_stock_only: bool = Query(default=False),
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(Ingredient)
        .where(Ingredient.organization_id == current_user.organization_id)
        .order_by(Ingredient.name.asc())
    ).all()
    items = [_serialize_ingredient(i) for i in rows]
    if low_stock_only:
        items = [i for i in items if i["is_low_stock"]]
    return items


@router.post("/ingredients", status_code=status.HTTP_201_CREATED, summary="Add a new kitchen ingredient")
def create_ingredient(
    payload: IngredientCreateRequest,
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    ing = Ingredient(
        organization_id=current_user.organization_id,
        name=payload.name.strip(),
        unit=payload.unit.strip(),
        available_quantity=round(payload.available_quantity, 2),
        minimum_stock_level=round(payload.minimum_stock_level, 2),
    )
    db.add(ing)
    db.commit()
    db.refresh(ing)
    return _serialize_ingredient(ing)


@router.put("/ingredients/{ingredient_id}", summary="Update ingredient details")
def update_ingredient(
    ingredient_id: int,
    payload: IngredientUpdateRequest,
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    ing = db.get(Ingredient, ingredient_id)
    if not ing or ing.organization_id != current_user.organization_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ingredient not found.")
    if payload.name is not None:
        ing.name = payload.name.strip()
    if payload.unit is not None:
        ing.unit = payload.unit.strip()
    if payload.available_quantity is not None:
        ing.available_quantity = round(payload.available_quantity, 2)
    if payload.minimum_stock_level is not None:
        ing.minimum_stock_level = round(payload.minimum_stock_level, 2)
    db.commit()
    db.refresh(ing)
    return _serialize_ingredient(ing)


@router.post("/ingredients/{ingredient_id}/movement", summary="Record stock received or ingredient usage")
def record_ingredient_movement(
    ingredient_id: int,
    payload: IngredientMovementRequest,
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    ing = db.get(Ingredient, ingredient_id)
    if not ing or ing.organization_id != current_user.organization_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ingredient not found.")

    if payload.movement_type == "received":
        ing.available_quantity = round(ing.available_quantity + payload.quantity, 2)
    else:
        if payload.quantity > ing.available_quantity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot record usage of {payload.quantity} {ing.unit}; only {ing.available_quantity} {ing.unit} available.",
            )
        ing.available_quantity = round(ing.available_quantity - payload.quantity, 2)

    mv = IngredientMovement(
        ingredient_id=ing.id,
        organization_id=current_user.organization_id,
        movement_type=payload.movement_type,
        quantity=round(payload.quantity, 2),
        note=payload.note.strip(),
    )
    db.add(mv)
    db.commit()
    db.refresh(ing)
    return _serialize_ingredient(ing)


@router.delete("/ingredients/{ingredient_id}", summary="Delete an ingredient")
def delete_ingredient(
    ingredient_id: int,
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    ing = db.get(Ingredient, ingredient_id)
    if not ing or ing.organization_id != current_user.organization_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ingredient not found.")
    db.delete(ing)
    db.commit()
    return {"message": f"Deleted ingredient #{ingredient_id}."}


# ---------------------------------------------------------------------------
# Kitchen Preparation (Connected to Restaurant ML Model + AI Buffer)
# ---------------------------------------------------------------------------
@router.get("/kitchen", summary="List saved AI kitchen preparation recommendations")
def list_kitchen_preparations(
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(KitchenPreparation)
        .where(KitchenPreparation.organization_id == current_user.organization_id)
        .order_by(KitchenPreparation.id.desc())
        .limit(100)
    ).all()
    return [
        {
            "id": r.id,
            "food_id": r.food_id,
            "food_item": r.food_name,
            "prediction_date": str(r.prediction_date),
            "meal_type": r.meal_type,
            "estimated_customers": r.estimated_customers,
            "predicted_demand": r.predicted_demand,
            "ai_buffer_percentage": r.ai_buffer_percentage,
            "buffer_quantity": r.buffer_quantity,
            "recommended_preparation": r.recommended_preparation,
            "model_version": r.model_version,
            "status": r.status,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.post("/kitchen/from-prediction", status_code=status.HTTP_201_CREATED, summary="Generate and save kitchen preparation recommendations from the Restaurant ML model")
def generate_kitchen_preparations(
    payload: KitchenFromPredictionRequest,
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    org_id = current_user.organization_id
    food_rows = db.scalars(select(Food).where(Food.organization_id == org_id)).all()
    food_map = {f.name.strip().lower(): f for f in food_rows}

    seen: set[str] = set()
    created = []
    skipped = []
    for raw_name in payload.item_names:
        cleaned = raw_name.strip()
        if not cleaned or cleaned.lower() in seen:
            continue
        seen.add(cleaned.lower())

        pred = predict_demand_for_item(
            sector="restaurant",
            item_name=cleaned,
            prediction_date=payload.prediction_date,
            expected_people=payload.estimated_customers,
            meal_type=payload.meal_type,
        )
        if pred["insufficient_data"] or pred["predicted_demand"] is None or pred["ai_buffer_percentage"] is None:
            skipped.append({"food_item": cleaned, "reason": pred.get("message")})
            continue

        matched_food = food_map.get(pred["item_name"].strip().lower())
        rec = KitchenPreparation(
            organization_id=org_id,
            food_id=matched_food.id if matched_food else None,
            food_name=pred["item_name"],
            prediction_date=payload.prediction_date,
            meal_type=pred.get("meal_type") or payload.meal_type,
            estimated_customers=payload.estimated_customers,
            predicted_demand=int(pred["predicted_demand"]),
            ai_buffer_percentage=float(pred["ai_buffer_percentage"]),
            buffer_quantity=float(pred["buffer_quantity"]),
            recommended_preparation=int(pred["recommended_preparation_quantity"]),
            model_version=pred.get("model_version"),
            status="Planned",
        )
        db.add(rec)
        created.append(rec)

    if created:
        db.commit()
        for r in created:
            db.refresh(r)

    return {
        "created_count": len(created),
        "skipped": skipped,
        "records": [
            {
                "id": r.id,
                "food_item": r.food_name,
                "prediction_date": str(r.prediction_date),
                "meal_type": r.meal_type,
                "estimated_customers": r.estimated_customers,
                "predicted_demand": r.predicted_demand,
                "ai_buffer_percentage": r.ai_buffer_percentage,
                "buffer_quantity": r.buffer_quantity,
                "recommended_preparation": r.recommended_preparation,
                "model_version": r.model_version,
                "status": r.status,
            }
            for r in created
        ],
    }


@router.put("/kitchen/{prep_id}/status", summary="Update kitchen preparation batch status")
def update_kitchen_status(
    prep_id: int,
    payload: UpdateKitchenStatusRequest,
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    rec = db.get(KitchenPreparation, prep_id)
    if not rec or rec.organization_id != current_user.organization_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Preparation record not found.")
    rec.status = payload.status
    db.commit()
    db.refresh(rec)
    return {"id": rec.id, "status": rec.status}


@router.delete("/kitchen/{prep_id}", summary="Delete a kitchen preparation recommendation")
def delete_kitchen_preparation(
    prep_id: int,
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    rec = db.get(KitchenPreparation, prep_id)
    if not rec or rec.organization_id != current_user.organization_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Preparation record not found.")
    db.delete(rec)
    db.commit()
    return {"message": f"Deleted kitchen preparation #{prep_id}."}
