"""Portal-specific protected API endpoints with backend organization-type enforcement."""

from collections import defaultdict
from datetime import date as DateType, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Food, Inventory, Organization, Preparation, Sales, User, Waste
from app.services.auth_service import require_portal
from app.services.common import safe_waste_percentage
from app.services.dashboard_service import build_dashboard_data

router = APIRouter(prefix="/api/portals", tags=["Portals"])


class ResidentCountUpdate(BaseModel):
    resident_count: int = Field(..., ge=0, le=100000)


@router.get("/canteen/summary", summary="Canteen portal dashboard metrics (canteen accounts only)")
def canteen_portal_summary(
    current_user: User = Depends(require_portal("canteen")),
    db: Session = Depends(get_db),
):
    base = build_dashboard_data(db, current_user.organization_id)
    return {
        "portal": "canteen",
        "organization_name": current_user.organization_name,
        "dashboard": base,
    }


@router.get("/hostel/summary", summary="Hostel portal dashboard metrics (hostel accounts only)")
def hostel_portal_summary(
    current_user: User = Depends(require_portal("hostel")),
    db: Session = Depends(get_db),
):
    org_id = current_user.organization_id
    org = db.get(Organization, org_id)
    residents = org.resident_count if org else 0
    today = DateType.today()

    preps = db.scalars(
        select(Preparation).where(Preparation.organization_id == org_id)
    ).all()
    sales_rows = db.scalars(
        select(Sales).where(Sales.organization_id == org_id)
    ).all()
    waste_rows = db.scalars(
        select(Waste).where(Waste.organization_id == org_id)
    ).all()

    total_prepared = sum(p.quantity_prepared for p in preps)
    total_consumed = sum(s.quantity_sold for s in sales_rows)
    total_wasted = sum(w.waste_quantity for w in waste_rows)
    total_leftover = sum(w.leftover_quantity for w in waste_rows)
    remaining_food = max(0.0, round(total_prepared - total_consumed, 2))
    todays_expected_meals = residents * 3  # Breakfast, Lunch, Dinner

    # Map meal consumption per meal_type by linking preparation dates/foods
    meal_map: dict[str, dict[str, float]] = {
        "Breakfast": {"meal_type": "Breakfast", "prepared": 0.0, "consumed": 0.0},
        "Lunch": {"meal_type": "Lunch", "prepared": 0.0, "consumed": 0.0},
        "Snacks": {"meal_type": "Snacks", "prepared": 0.0, "consumed": 0.0},
        "Dinner": {"meal_type": "Dinner", "prepared": 0.0, "consumed": 0.0},
    }
    prep_meal_lookup: dict[tuple[DateType, int], str] = {}
    for p in preps:
        key = p.meal_type if p.meal_type in meal_map else "Lunch"
        meal_map[key]["prepared"] += p.quantity_prepared
        prep_meal_lookup[(p.date, p.food_id)] = key

    for s in sales_rows:
        meal = prep_meal_lookup.get((s.date, s.food_id), "Lunch")
        meal_map[meal]["consumed"] += s.quantity_sold

    today_prepared = sum(p.quantity_prepared for p in preps if p.date == today)

    return {
        "portal": "hostel",
        "organization_name": current_user.organization_name,
        "total_residents": residents,
        "todays_expected_meals": todays_expected_meals,
        "todays_prepared_meals": round(today_prepared, 2),
        "meals_prepared": round(total_prepared, 2),
        "meals_consumed": round(total_consumed, 2),
        "remaining_food": remaining_food,
        "total_food_wasted": round(total_wasted, 2),
        "total_leftover": round(total_leftover, 2),
        "food_waste_percentage": safe_waste_percentage(total_wasted, total_prepared),
        "meal_wise_consumption": [
            {
                "meal_type": v["meal_type"],
                "prepared": round(v["prepared"], 2),
                "consumed": round(v["consumed"], 2),
            }
            for v in meal_map.values()
        ],
    }


@router.put("/hostel/residents", summary="Update hostel resident count (hostel accounts only)")
def update_hostel_residents(
    payload: ResidentCountUpdate,
    current_user: User = Depends(require_portal("hostel")),
    db: Session = Depends(get_db),
):
    org = db.get(Organization, current_user.organization_id)
    if not org:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found.")
    org.resident_count = payload.resident_count
    db.commit()
    db.refresh(org)
    return {"resident_count": org.resident_count, "todays_expected_meals": org.resident_count * 3}


@router.get("/restaurant/summary", summary="Restaurant portal dashboard metrics (restaurant accounts only)")
def restaurant_portal_summary(
    current_user: User = Depends(require_portal("restaurant")),
    db: Session = Depends(get_db),
):
    org_id = current_user.organization_id
    base = build_dashboard_data(db, org_id)

    sales_rows = db.scalars(
        select(Sales)
        .options(joinedload(Sales.food))
        .where(Sales.organization_id == org_id)
    ).all()

    dish_map: dict[int, dict[str, float | str]] = defaultdict(
        lambda: {"dish_name": "", "quantity_sold": 0.0, "revenue": 0.0}
    )
    for s in sales_rows:
        dish_map[s.food_id]["dish_name"] = s.food.name if s.food else f"Dish #{s.food_id}"
        dish_map[s.food_id]["quantity_sold"] = float(dish_map[s.food_id]["quantity_sold"]) + s.quantity_sold
        dish_map[s.food_id]["revenue"] = float(dish_map[s.food_id]["revenue"]) + s.total_amount

    best_selling = sorted(
        [
            {
                "food_id": fid,
                "dish_name": str(vals["dish_name"]),
                "quantity_sold": round(float(vals["quantity_sold"]), 2),
                "revenue": round(float(vals["revenue"]), 2),
            }
            for fid, vals in dish_map.items()
        ],
        key=lambda x: x["quantity_sold"],
        reverse=True,
    )[:6]

    return {
        "portal": "restaurant",
        "organization_name": current_user.organization_name,
        "total_orders": len(sales_rows),
        "total_customers": base.total_customers,
        "total_revenue": base.total_sales_amount,
        "food_prepared": base.total_food_prepared,
        "food_sold": base.total_food_sold,
        "food_wasted": base.total_food_wasted,
        "food_waste_percentage": base.food_waste_percentage,
        "best_selling_dishes": best_selling,
        "waste_analysis": base.food_waste_comparison,
        "daily_sales_chart": base.daily_sales_chart,
    }


@router.get("/retailer/summary", summary="Retailer portal dashboard metrics (retailer accounts only)")
def retailer_portal_summary(
    current_user: User = Depends(require_portal("retailer")),
    db: Session = Depends(get_db),
):
    org_id = current_user.organization_id
    today = DateType.today()
    expiring_cutoff = today + timedelta(days=7)

    products_count = db.scalar(select(func.count(Food.id)).where(Food.organization_id == org_id)) or 0
    inv_rows = db.scalars(
        select(Inventory).where(Inventory.organization_id == org_id)
    ).all()
    sales_rows = db.scalars(
        select(Sales).where(Sales.organization_id == org_id)
    ).all()
    waste_rows = db.scalars(
        select(Waste).options(joinedload(Waste.food)).where(Waste.organization_id == org_id)
    ).all()

    total_stock_available = round(sum(i.quantity for i in inv_rows if i.expiry_date >= today), 2)
    low_stock_products = sum(1 for i in inv_rows if i.stock_status in {"Low Stock", "Out of Stock"})
    expiring_products = sum(1 for i in inv_rows if today <= i.expiry_date <= expiring_cutoff)
    expired_products = sum(1 for i in inv_rows if i.expiry_date < today or i.stock_status == "Expired")
    damaged_units = round(sum(i.damaged_quantity for i in inv_rows), 2)

    products_sold = round(sum(s.quantity_sold for s in sales_rows), 2)
    total_sales = round(sum(s.total_amount for s in sales_rows), 2)

    waste_by_product: dict[str, float] = defaultdict(float)
    for w in waste_rows:
        name = w.food.name if w.food else f"Product #{w.food_id}"
        waste_by_product[name] += w.waste_quantity

    product_waste_analysis = sorted(
        [{"product_name": k, "waste_quantity": round(v, 2)} for k, v in waste_by_product.items()],
        key=lambda x: x["waste_quantity"],
        reverse=True,
    )

    expiry_alerts = [
        {
            "id": i.id,
            "item_name": i.item_name,
            "quantity": i.quantity,
            "unit": i.unit,
            "expiry_date": i.expiry_date.isoformat(),
            "supplier_name": i.supplier_name,
            "stock_status": i.stock_status,
            "days_left": (i.expiry_date - today).days,
        }
        for i in sorted(inv_rows, key=lambda x: x.expiry_date)
        if i.expiry_date <= expiring_cutoff or i.stock_status in {"Low Stock", "Out of Stock", "Expired"}
    ][:8]

    return {
        "portal": "retailer",
        "organization_name": current_user.organization_name,
        "total_products": max(products_count, len(inv_rows)),
        "catalog_products": products_count,
        "stock_items": len(inv_rows),
        "total_stock_available": total_stock_available,
        "products_sold": products_sold,
        "low_stock_products": low_stock_products,
        "expiring_products": expiring_products,
        "expired_products": expired_products,
        "damaged_units": damaged_units,
        "total_sales": total_sales,
        "product_waste_analysis": product_waste_analysis,
        "expiry_alerts": expiry_alerts,
    }
