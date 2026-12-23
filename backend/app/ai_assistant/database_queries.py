"""Predefined, parameterized SQLAlchemy query functions for SmartFood AI Assistant.

SECURITY:
- Never executes arbitrary or LLM-generated SQL.
- Every query filters strictly by `organization_id` from the authenticated user session.
- Works identically on PostgreSQL (`smartfood_ai`) and local SQLite fallback.
"""

from datetime import date, timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import (
    DemandPrediction,
    Food,
    Inventory,
    Organization,
    Preparation,
    Sales,
    Waste,
)


def _today() -> date:
    return date.today()


def run_intent_query(
    db: Session,
    intent: str,
    organization_id: int,
    portal_type: str,
) -> tuple[str, dict[str, Any]]:
    """Execute an approved parameterized query for the detected intent."""
    today = _today()
    yesterday = today - timedelta(days=1)
    week_start = today - timedelta(days=6)
    month_start = today - timedelta(days=29)

    if intent in ("sales_today", "orders_today", "revenue_today"):
        rows = db.execute(
            select(
                func.coalesce(func.sum(Sales.quantity_sold), 0.0),
                func.coalesce(func.sum(Sales.customer_count), 0),
                func.coalesce(func.sum(Sales.total_amount), 0.0),
                func.count(Sales.id),
            ).where(Sales.organization_id == organization_id, Sales.date == today)
        ).one()
        qty, customers, revenue, count = float(rows[0]), int(rows[1]), round(float(rows[2]), 2), int(rows[3])
        if count == 0:
            # Fallback summary of most recent recorded day (transparently labelled)
            latest_date = db.scalar(
                select(func.max(Sales.date)).where(Sales.organization_id == organization_id)
            )
            if not latest_date:
                return "empty", {"message": "No sales records found for your organization yet."}
            lrows = db.execute(
                select(
                    func.coalesce(func.sum(Sales.quantity_sold), 0.0),
                    func.coalesce(func.sum(Sales.customer_count), 0),
                    func.coalesce(func.sum(Sales.total_amount), 0.0),
                    func.count(Sales.id),
                ).where(Sales.organization_id == organization_id, Sales.date == latest_date)
            ).one()
            return "database", {
                "requested_date": str(today),
                "today_records": 0,
                "latest_recorded_date": str(latest_date),
                "latest_quantity_sold": round(float(lrows[0]), 2),
                "latest_customers": int(lrows[1]),
                "latest_revenue": round(float(lrows[2]), 2),
                "latest_orders": int(lrows[3]),
            }
        return "database", {
            "date": str(today),
            "quantity_sold": round(qty, 2),
            "customers": customers,
            "revenue": revenue,
            "order_records": count,
        }

    if intent == "sales_compare":
        t_row = db.execute(
            select(
                func.coalesce(func.sum(Sales.quantity_sold), 0.0),
                func.coalesce(func.sum(Sales.total_amount), 0.0),
            ).where(Sales.organization_id == organization_id, Sales.date == today)
        ).one()
        y_row = db.execute(
            select(
                func.coalesce(func.sum(Sales.quantity_sold), 0.0),
                func.coalesce(func.sum(Sales.total_amount), 0.0),
            ).where(Sales.organization_id == organization_id, Sales.date == yesterday)
        ).one()
        t_qty, t_rev = round(float(t_row[0]), 2), round(float(t_row[1]), 2)
        y_qty, y_rev = round(float(y_row[0]), 2), round(float(y_row[1]), 2)
        if t_qty == 0 and y_qty == 0:
            return "empty", {"message": "No sales records for today or yesterday."}
        diff_qty = round(t_qty - y_qty, 2)
        pct = round((diff_qty / y_qty) * 100, 1) if y_qty > 0 else None
        return "database", {
            "today_date": str(today),
            "today_qty": t_qty,
            "today_revenue": t_rev,
            "yesterday_date": str(yesterday),
            "yesterday_qty": y_qty,
            "yesterday_revenue": y_rev,
            "qty_change": diff_qty,
            "pct_change": pct,
        }

    if intent in ("top_selling", "slow_moving"):
        order_col = func.sum(Sales.quantity_sold).desc() if intent == "top_selling" else func.sum(Sales.quantity_sold).asc()
        rows = db.execute(
            select(
                Food.name,
                func.coalesce(func.sum(Sales.quantity_sold), 0.0).label("sold"),
                func.coalesce(func.sum(Sales.total_amount), 0.0).label("revenue"),
            )
            .join(Sales, Sales.food_id == Food.id)
            .where(Sales.organization_id == organization_id)
            .group_by(Food.id, Food.name)
            .order_by(order_col)
            .limit(5)
        ).all()
        if not rows:
            return "empty", {"message": "No sales records available to rank items."}
        return "database", {
            "ranking": "highest" if intent == "top_selling" else "lowest",
            "items": [
                {"name": r[0], "quantity_sold": round(float(r[1]), 2), "revenue": round(float(r[2]), 2)}
                for r in rows
            ],
        }

    if intent in ("waste_week", "waste_month"):
        start = week_start if intent == "waste_week" else month_start
        label = "last 7 days" if intent == "waste_week" else "last 30 days"
        w_row = db.execute(
            select(
                func.coalesce(func.sum(Waste.waste_quantity), 0.0),
                func.coalesce(func.sum(Waste.leftover_quantity), 0.0),
                func.count(Waste.id),
            ).where(Waste.organization_id == organization_id, Waste.date >= start)
        ).one()
        prep_total = float(
            db.scalar(
                select(func.coalesce(func.sum(Preparation.quantity_prepared), 0.0)).where(
                    Preparation.organization_id == organization_id, Preparation.date >= start
                )
            )
            or 0.0
        )
        discarded = round(float(w_row[0]), 2)
        leftover = round(float(w_row[1]), 2)
        count = int(w_row[2])
        if count == 0:
            return "empty", {"message": f"No waste records found in the {label}."}
        waste_pct = round((discarded / prep_total) * 100, 1) if prep_total > 0 else None
        return "database", {
            "period": label,
            "start_date": str(start),
            "end_date": str(today),
            "discarded_quantity": discarded,
            "leftover_quantity": leftover,
            "prepared_quantity": round(prep_total, 2),
            "waste_percentage": waste_pct,
            "records_count": count,
        }

    if intent in ("waste_top", "reduce_waste", "unsold_high"):
        metric = Waste.leftover_quantity if intent == "unsold_high" else Waste.waste_quantity
        rows = db.execute(
            select(
                Food.name,
                func.coalesce(func.sum(Waste.waste_quantity), 0.0).label("discarded"),
                func.coalesce(func.sum(Waste.leftover_quantity), 0.0).label("leftover"),
            )
            .join(Waste, Waste.food_id == Food.id)
            .where(Waste.organization_id == organization_id)
            .group_by(Food.id, Food.name)
            .order_by(func.sum(metric).desc())
            .limit(5)
        ).all()
        if not rows:
            return "empty", {"message": "No waste/leftover records found yet."}
        return "database", {
            "items": [
                {"name": r[0], "discarded": round(float(r[1]), 2), "leftover": round(float(r[2]), 2)}
                for r in rows
            ],
        }

    if intent in ("waste_by_meal", "meal_compare", "weekly_consumption"):
        prep_rows = db.execute(
            select(
                Preparation.meal_type,
                func.coalesce(func.sum(Preparation.quantity_prepared), 0.0),
            )
            .where(Preparation.organization_id == organization_id, Preparation.date >= week_start)
            .group_by(Preparation.meal_type)
        ).all()
        if not prep_rows:
            return "empty", {"message": "No meal preparation records found for the last 7 days."}
        return "database", {
            "period": f"{week_start} to {today}",
            "meals": [{"meal_type": r[0], "prepared": round(float(r[1]), 2)} for r in prep_rows],
        }

    if intent == "meal_attendance":
        org = db.scalar(select(Organization).where(Organization.id == organization_id))
        residents = int(org.resident_count) if org else 0
        prep_today = float(
            db.scalar(
                select(func.coalesce(func.sum(Preparation.quantity_prepared), 0.0)).where(
                    Preparation.organization_id == organization_id, Preparation.date == today
                )
            )
            or 0.0
        )
        if residents == 0 and prep_today == 0:
            return "empty", {"message": "No resident count or meal preparation records found yet."}
        return "database", {
            "date": str(today),
            "registered_residents": residents,
            "todays_meals_prepared": round(prep_today, 2),
        }

    if intent == "inventory_low":
        items = db.scalars(
            select(Inventory)
            .where(
                Inventory.organization_id == organization_id,
                Inventory.stock_status.in_(["Low Stock", "Out of Stock", "Expired"]),
            )
            .order_by(Inventory.expiry_date.asc())
            .limit(10)
        ).all()
        if not items:
            total_inv = int(
                db.scalar(
                    select(func.count(Inventory.id)).where(Inventory.organization_id == organization_id)
                )
                or 0
            )
            if total_inv == 0:
                return "empty", {"message": "No inventory items added yet."}
            return "database", {"low_stock_items": [], "message": "All tracked inventory items are currently In Stock."}
        return "database", {
            "low_stock_items": [
                {
                    "item_name": i.item_name,
                    "quantity": i.quantity,
                    "unit": i.unit,
                    "status": i.stock_status,
                    "expiry_date": str(i.expiry_date),
                }
                for i in items
            ]
        }

    if intent == "expiry_near":
        cutoff = today + timedelta(days=7)
        items = db.scalars(
            select(Inventory)
            .where(Inventory.organization_id == organization_id, Inventory.expiry_date <= cutoff)
            .order_by(Inventory.expiry_date.asc())
            .limit(10)
        ).all()
        if not items:
            total_inv = int(
                db.scalar(
                    select(func.count(Inventory.id)).where(Inventory.organization_id == organization_id)
                )
                or 0
            )
            if total_inv == 0:
                return "empty", {"message": "No inventory items added yet."}
            return "database", {"expiring_items": [], "cutoff_date": str(cutoff)}
        return "database", {
            "cutoff_date": str(cutoff),
            "expiring_items": [
                {
                    "item_name": i.item_name,
                    "quantity": i.quantity,
                    "unit": i.unit,
                    "expiry_date": str(i.expiry_date),
                    "days_left": (i.expiry_date - today).days,
                    "status": i.stock_status,
                }
                for i in items
            ],
        }

    if intent == "inventory_current":
        items = db.scalars(
            select(Inventory)
            .where(Inventory.organization_id == organization_id)
            .order_by(Inventory.item_name.asc())
            .limit(12)
        ).all()
        if not items:
            return "empty", {"message": "No inventory items recorded yet."}
        return "database", {
            "total_items": len(items),
            "items": [
                {
                    "item_name": i.item_name,
                    "quantity": i.quantity,
                    "unit": i.unit,
                    "status": i.stock_status,
                    "expiry_date": str(i.expiry_date),
                }
                for i in items
            ],
        }

    if intent in ("demand_tomorrow", "prepare_recommendation"):
        preds = db.execute(
            select(
                Food.name,
                DemandPrediction.meal_type,
                DemandPrediction.prediction_date,
                DemandPrediction.recommended_plates,
                DemandPrediction.expected_people,
                DemandPrediction.calculation_method,
            )
            .join(Food, Food.id == DemandPrediction.food_id)
            .where(DemandPrediction.organization_id == organization_id)
            .order_by(DemandPrediction.prediction_date.desc(), DemandPrediction.id.desc())
            .limit(5)
        ).all()
        if preds:
            return "database", {
                "source_type": "saved_predictions",
                "predictions": [
                    {
                        "food_item": r[0],
                        "meal_type": r[1],
                        "date": str(r[2]),
                        "recommended_plates": int(r[3]),
                        "expected_people": int(r[4]),
                        "method": r[5],
                    }
                    for r in preds
                ],
            }
        # Honest fallback to historical daily average per item
        sales_rows = db.execute(
            select(
                Food.name,
                func.coalesce(func.sum(Sales.quantity_sold), 0.0),
                func.count(func.distinct(Sales.date)),
            )
            .join(Sales, Sales.food_id == Food.id)
            .where(Sales.organization_id == organization_id, Sales.date >= month_start)
            .group_by(Food.id, Food.name)
            .order_by(func.sum(Sales.quantity_sold).desc())
            .limit(5)
        ).all()
        if not sales_rows:
            return "empty", {"message": "Not enough historical sales or saved demand predictions yet."}
        return "database", {
            "source_type": "historical_average",
            "note": "No trained ML model predictions saved yet; showing 30-day historical daily averages.",
            "recommendations": [
                {
                    "food_item": r[0],
                    "avg_daily_sold": round(float(r[1]) / max(1, int(r[2])), 1),
                    "recommended_quantity": max(0, round(float(r[1]) / max(1, int(r[2])))),
                }
                for r in sales_rows
            ],
        }

    # Default overview across the authenticated portal
    total_prep = float(
        db.scalar(select(func.coalesce(func.sum(Preparation.quantity_prepared), 0.0)).where(Preparation.organization_id == organization_id)) or 0.0
    )
    total_sold = float(
        db.scalar(select(func.coalesce(func.sum(Sales.quantity_sold), 0.0)).where(Sales.organization_id == organization_id)) or 0.0
    )
    total_rev = float(
        db.scalar(select(func.coalesce(func.sum(Sales.total_amount), 0.0)).where(Sales.organization_id == organization_id)) or 0.0
    )
    total_waste = float(
        db.scalar(select(func.coalesce(func.sum(Waste.waste_quantity), 0.0)).where(Waste.organization_id == organization_id)) or 0.0
    )
    low_stock = int(
        db.scalar(
            select(func.count(Inventory.id)).where(
                Inventory.organization_id == organization_id,
                Inventory.stock_status.in_(["Low Stock", "Out of Stock", "Expired"]),
            )
        )
        or 0
    )
    if total_prep == 0 and total_sold == 0 and total_waste == 0 and low_stock == 0:
        return "empty", {"message": "No operational records found yet for your organization."}
    waste_pct = round((total_waste / total_prep) * 100, 1) if total_prep > 0 else 0.0
    return "database", {
        "portal": portal_type,
        "total_prepared": round(total_prep, 2),
        "total_sold": round(total_sold, 2),
        "total_revenue": round(total_rev, 2),
        "total_discarded": round(total_waste, 2),
        "waste_percentage": waste_pct,
        "low_stock_count": low_stock,
    }
