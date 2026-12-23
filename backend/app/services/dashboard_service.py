"""Dynamic Overview Dashboard statistics computed directly from SQLite records."""

from collections import defaultdict

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models import Food, HistoricalData, Inventory, Preparation, Sales, Waste
from app.schemas.dashboard import (
    DailySalesPoint,
    DashboardOut,
    FoodWasteComparisonPoint,
    LowStockAlertItem,
    MonthlyWastePoint,
    RecentActivityItem,
    WeeklyWastePoint,
)
from app.services.common import safe_waste_percentage


def _week_key(dt) -> str:
    iso_year, iso_week, _ = dt.isocalendar()
    return f"{iso_year}-W{iso_week:02d}"


def build_dashboard_data(db: Session, organization_id: int) -> DashboardOut:
    """Calculate all KPIs, charts, alerts, and recent activity scoped to one organization."""
    preps = db.scalars(
        select(Preparation)
        .options(joinedload(Preparation.food))
        .where(Preparation.organization_id == organization_id)
    ).all()
    sales_rows = db.scalars(
        select(Sales)
        .options(joinedload(Sales.food))
        .where(Sales.organization_id == organization_id)
    ).all()
    waste_rows = db.scalars(
        select(Waste)
        .options(joinedload(Waste.food))
        .where(Waste.organization_id == organization_id)
    ).all()
    inventory_rows = db.scalars(
        select(Inventory)
        .where(Inventory.organization_id == organization_id)
        .order_by(Inventory.expiry_date.asc())
    ).all()
    history_rows = db.scalars(
        select(HistoricalData)
        .options(joinedload(HistoricalData.food))
        .where(HistoricalData.organization_id == organization_id)
    ).all()
    total_food_items = (
        db.scalar(select(func.count(Food.id)).where(Food.organization_id == organization_id)) or 0
    )

    has_operational = bool(preps or sales_rows or waste_rows)
    if has_operational:
        data_source = "operational"
    elif history_rows:
        data_source = "historical"
    else:
        data_source = "empty"

    # Aggregation buckets
    daily_sales: dict[str, dict[str, float | int]] = defaultdict(
        lambda: {"quantity_sold": 0.0, "total_amount": 0.0, "customers": 0}
    )
    weekly_waste: dict[str, dict[str, float]] = defaultdict(
        lambda: {"leftover_quantity": 0.0, "waste_quantity": 0.0}
    )
    monthly: dict[str, dict[str, float]] = defaultdict(
        lambda: {"prepared_quantity": 0.0, "sold_quantity": 0.0, "waste_quantity": 0.0}
    )
    food_comp: dict[int, dict[str, float | str]] = defaultdict(
        lambda: {
            "food_name": "",
            "prepared_quantity": 0.0,
            "sold_quantity": 0.0,
            "leftover_quantity": 0.0,
            "waste_quantity": 0.0,
        }
    )

    total_prepared = 0.0
    total_sold = 0.0
    total_wasted = 0.0
    total_leftover = 0.0
    total_customers = 0
    total_sales_amount = 0.0

    if data_source == "operational":
        for p in preps:
            total_prepared += p.quantity_prepared
            month = p.date.strftime("%Y-%m")
            monthly[month]["prepared_quantity"] += p.quantity_prepared
            food_comp[p.food_id]["food_name"] = p.food.name if p.food else f"Food #{p.food_id}"
            food_comp[p.food_id]["prepared_quantity"] = float(food_comp[p.food_id]["prepared_quantity"]) + p.quantity_prepared

        for s in sales_rows:
            total_sold += s.quantity_sold
            total_customers += s.customer_count
            total_sales_amount += s.total_amount
            day = s.date.isoformat()
            daily_sales[day]["quantity_sold"] = float(daily_sales[day]["quantity_sold"]) + s.quantity_sold
            daily_sales[day]["total_amount"] = float(daily_sales[day]["total_amount"]) + s.total_amount
            daily_sales[day]["customers"] = int(daily_sales[day]["customers"]) + s.customer_count
            month = s.date.strftime("%Y-%m")
            monthly[month]["sold_quantity"] += s.quantity_sold
            food_comp[s.food_id]["food_name"] = s.food.name if s.food else f"Food #{s.food_id}"
            food_comp[s.food_id]["sold_quantity"] = float(food_comp[s.food_id]["sold_quantity"]) + s.quantity_sold

        for w in waste_rows:
            total_leftover += w.leftover_quantity
            total_wasted += w.waste_quantity
            week = _week_key(w.date)
            weekly_waste[week]["leftover_quantity"] += w.leftover_quantity
            weekly_waste[week]["waste_quantity"] += w.waste_quantity
            month = w.date.strftime("%Y-%m")
            monthly[month]["waste_quantity"] += w.waste_quantity
            food_comp[w.food_id]["food_name"] = w.food.name if w.food else f"Food #{w.food_id}"
            food_comp[w.food_id]["leftover_quantity"] = float(food_comp[w.food_id]["leftover_quantity"]) + w.leftover_quantity
            food_comp[w.food_id]["waste_quantity"] = float(food_comp[w.food_id]["waste_quantity"]) + w.waste_quantity
    elif data_source == "historical":
        for h in history_rows:
            price = h.food.price if h.food else 0.0
            est_amount = round(h.quantity_sold * price, 2)
            total_prepared += h.quantity_prepared
            total_sold += h.quantity_sold
            total_customers += h.customer_count
            total_sales_amount += est_amount
            total_leftover += h.leftover_quantity
            total_wasted += h.waste_quantity

            day = h.date.isoformat()
            daily_sales[day]["quantity_sold"] = float(daily_sales[day]["quantity_sold"]) + h.quantity_sold
            daily_sales[day]["total_amount"] = float(daily_sales[day]["total_amount"]) + est_amount
            daily_sales[day]["customers"] = int(daily_sales[day]["customers"]) + h.customer_count

            week = _week_key(h.date)
            weekly_waste[week]["leftover_quantity"] += h.leftover_quantity
            weekly_waste[week]["waste_quantity"] += h.waste_quantity

            month = h.date.strftime("%Y-%m")
            monthly[month]["prepared_quantity"] += h.quantity_prepared
            monthly[month]["sold_quantity"] += h.quantity_sold
            monthly[month]["waste_quantity"] += h.waste_quantity

            food_comp[h.food_id]["food_name"] = h.food.name if h.food else f"Food #{h.food_id}"
            food_comp[h.food_id]["prepared_quantity"] = float(food_comp[h.food_id]["prepared_quantity"]) + h.quantity_prepared
            food_comp[h.food_id]["sold_quantity"] = float(food_comp[h.food_id]["sold_quantity"]) + h.quantity_sold
            food_comp[h.food_id]["leftover_quantity"] = float(food_comp[h.food_id]["leftover_quantity"]) + h.leftover_quantity
            food_comp[h.food_id]["waste_quantity"] = float(food_comp[h.food_id]["waste_quantity"]) + h.waste_quantity

    # Build chart arrays sorted chronologically / by waste descending
    daily_sales_chart = [
        DailySalesPoint(
            date=day,
            quantity_sold=round(float(vals["quantity_sold"]), 2),
            total_amount=round(float(vals["total_amount"]), 2),
            customers=int(vals["customers"]),
        )
        for day, vals in sorted(daily_sales.items())[-14:]
    ]

    weekly_waste_chart = [
        WeeklyWastePoint(
            week=wk,
            leftover_quantity=round(vals["leftover_quantity"], 2),
            waste_quantity=round(vals["waste_quantity"], 2),
        )
        for wk, vals in sorted(weekly_waste.items())[-12:]
    ]

    monthly_waste_analysis = [
        MonthlyWastePoint(
            month=mo,
            prepared_quantity=round(vals["prepared_quantity"], 2),
            sold_quantity=round(vals["sold_quantity"], 2),
            waste_quantity=round(vals["waste_quantity"], 2),
            waste_percentage=safe_waste_percentage(vals["waste_quantity"], vals["prepared_quantity"]),
        )
        for mo, vals in sorted(monthly.items())[-12:]
    ]

    food_waste_comparison = sorted(
        [
            FoodWasteComparisonPoint(
                food_id=fid,
                food_name=str(vals["food_name"]),
                prepared_quantity=round(float(vals["prepared_quantity"]), 2),
                sold_quantity=round(float(vals["sold_quantity"]), 2),
                leftover_quantity=round(float(vals["leftover_quantity"]), 2),
                waste_quantity=round(float(vals["waste_quantity"]), 2),
            )
            for fid, vals in food_comp.items()
        ],
        key=lambda item: item.waste_quantity,
        reverse=True,
    )

    # Low stock / expiring / out-of-stock alerts
    low_stock_alerts = [
        LowStockAlertItem(
            id=item.id,
            item_name=item.item_name,
            quantity=item.quantity,
            unit=item.unit,
            stock_status=item.stock_status,
            expiry_date=item.expiry_date.isoformat(),
        )
        for item in inventory_rows
        if item.stock_status in {"Low Stock", "Out of Stock", "Expired"}
    ]

    # Recent activities (most recent 10 entries across modules)
    activities: list[RecentActivityItem] = []
    for p in preps:
        activities.append(
            RecentActivityItem(
                id=f"prep-{p.id}",
                type="preparation",
                title=f"Prepared {p.food.name if p.food else f'Food #{p.food_id}'}",
                detail=f"{p.quantity_prepared:g} plates ({p.meal_type})",
                date=p.date.isoformat(),
            )
        )
    for s in sales_rows:
        activities.append(
            RecentActivityItem(
                id=f"sale-{s.id}",
                type="sales",
                title=f"Sold {s.food.name if s.food else f'Food #{s.food_id}'}",
                detail=f"{s.quantity_sold:g} plates • ₹{s.total_amount:,.2f} • {s.customer_count} customers",
                date=s.date.isoformat(),
            )
        )
    for w in waste_rows:
        activities.append(
            RecentActivityItem(
                id=f"waste-{w.id}",
                type="waste",
                title=f"Waste logged: {w.food.name if w.food else f'Food #{w.food_id}'}",
                detail=f"{w.waste_quantity:g} wasted, {w.leftover_quantity:g} leftover ({w.waste_reason})",
                date=w.date.isoformat(),
            )
        )
    for item in inventory_rows:
        activities.append(
            RecentActivityItem(
                id=f"inv-{item.id}",
                type="inventory",
                title=f"Inventory: {item.item_name}",
                detail=f"{item.quantity:g} {item.unit} ({item.stock_status})",
                date=item.purchase_date.isoformat(),
            )
        )
    if not activities:
        for h in history_rows:
            activities.append(
                RecentActivityItem(
                    id=f"hist-{h.id}",
                    type="history",
                    title=f"Historical: {h.food.name if h.food else f'Food #{h.food_id}'}",
                    detail=f"Prep {h.quantity_prepared:g}, Sold {h.quantity_sold:g}, Waste {h.waste_quantity:g} ({h.meal_type})",
                    date=h.date.isoformat(),
                )
            )

    activities.sort(key=lambda item: (item.date, item.id), reverse=True)

    return DashboardOut(
        total_food_prepared=round(total_prepared, 2),
        total_food_sold=round(total_sold, 2),
        total_food_wasted=round(total_wasted, 2),
        total_leftover=round(total_leftover, 2),
        total_customers=total_customers,
        total_sales_amount=round(total_sales_amount, 2),
        food_waste_percentage=safe_waste_percentage(total_wasted, total_prepared),
        total_inventory_items=len(inventory_rows),
        low_stock_count=len(low_stock_alerts),
        total_food_items=total_food_items,
        historical_records_count=len(history_rows),
        data_source=data_source,
        daily_sales_chart=daily_sales_chart,
        weekly_waste_chart=weekly_waste_chart,
        monthly_waste_analysis=monthly_waste_analysis,
        food_waste_comparison=food_waste_comparison,
        recent_activities=activities[:10],
        low_stock_alerts=low_stock_alerts,
    )
