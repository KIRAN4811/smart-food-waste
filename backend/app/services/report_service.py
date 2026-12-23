"""Reporting service for Daily, Weekly, and Monthly summaries from SQLite."""

from collections import defaultdict
from datetime import date as DateType

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models import HistoricalData, Preparation, Sales, Waste
from app.schemas.reports import PeriodReportRow, ReportOut, ReportSummary
from app.services.common import safe_waste_percentage


def _bucket_label(dt: DateType, report_type: str) -> str:
    if report_type == "daily":
        return dt.isoformat()
    if report_type == "weekly":
        iso_year, iso_week, _ = dt.isocalendar()
        return f"{iso_year}-W{iso_week:02d}"
    return dt.strftime("%Y-%m")


def _in_date_range(dt: DateType, start_date: DateType | None, end_date: DateType | None) -> bool:
    if start_date and dt < start_date:
        return False
    if end_date and dt > end_date:
        return False
    return True


def build_period_report(
    db: Session,
    report_type: str,
    organization_id: int,
    start_date: DateType | None = None,
    end_date: DateType | None = None,
) -> ReportOut:
    """Aggregate database records scoped to one organization by day, week, or month."""
    preps = [
        p
        for p in db.scalars(
            select(Preparation).where(Preparation.organization_id == organization_id)
        ).all()
        if _in_date_range(p.date, start_date, end_date)
    ]
    sales_rows = [
        s
        for s in db.scalars(select(Sales).where(Sales.organization_id == organization_id)).all()
        if _in_date_range(s.date, start_date, end_date)
    ]
    waste_rows = [
        w
        for w in db.scalars(select(Waste).where(Waste.organization_id == organization_id)).all()
        if _in_date_range(w.date, start_date, end_date)
    ]
    history_rows = [
        h
        for h in db.scalars(
            select(HistoricalData)
            .options(joinedload(HistoricalData.food))
            .where(HistoricalData.organization_id == organization_id)
        ).all()
        if _in_date_range(h.date, start_date, end_date)
    ]

    if preps or sales_rows or waste_rows:
        data_source = "operational"
    elif history_rows:
        data_source = "historical"
    else:
        data_source = "empty"

    buckets: dict[str, dict[str, float | int]] = defaultdict(
        lambda: {
            "quantity_prepared": 0.0,
            "quantity_sold": 0.0,
            "total_customers": 0,
            "total_sales_amount": 0.0,
            "leftover_quantity": 0.0,
            "waste_quantity": 0.0,
        }
    )

    if data_source == "operational":
        for p in preps:
            key = _bucket_label(p.date, report_type)
            buckets[key]["quantity_prepared"] = float(buckets[key]["quantity_prepared"]) + p.quantity_prepared
        for s in sales_rows:
            key = _bucket_label(s.date, report_type)
            buckets[key]["quantity_sold"] = float(buckets[key]["quantity_sold"]) + s.quantity_sold
            buckets[key]["total_customers"] = int(buckets[key]["total_customers"]) + s.customer_count
            buckets[key]["total_sales_amount"] = float(buckets[key]["total_sales_amount"]) + s.total_amount
        for w in waste_rows:
            key = _bucket_label(w.date, report_type)
            buckets[key]["leftover_quantity"] = float(buckets[key]["leftover_quantity"]) + w.leftover_quantity
            buckets[key]["waste_quantity"] = float(buckets[key]["waste_quantity"]) + w.waste_quantity
    elif data_source == "historical":
        for h in history_rows:
            key = _bucket_label(h.date, report_type)
            price = h.food.price if h.food else 0.0
            buckets[key]["quantity_prepared"] = float(buckets[key]["quantity_prepared"]) + h.quantity_prepared
            buckets[key]["quantity_sold"] = float(buckets[key]["quantity_sold"]) + h.quantity_sold
            buckets[key]["total_customers"] = int(buckets[key]["total_customers"]) + h.customer_count
            buckets[key]["total_sales_amount"] = float(buckets[key]["total_sales_amount"]) + round(h.quantity_sold * price, 2)
            buckets[key]["leftover_quantity"] = float(buckets[key]["leftover_quantity"]) + h.leftover_quantity
            buckets[key]["waste_quantity"] = float(buckets[key]["waste_quantity"]) + h.waste_quantity

    rows: list[PeriodReportRow] = []
    tot_prepared = 0.0
    tot_sold = 0.0
    tot_customers = 0
    tot_amount = 0.0
    tot_leftover = 0.0
    tot_waste = 0.0

    for period in sorted(buckets.keys()):
        b = buckets[period]
        prep_val = round(float(b["quantity_prepared"]), 2)
        sold_val = round(float(b["quantity_sold"]), 2)
        cust_val = int(b["total_customers"])
        amt_val = round(float(b["total_sales_amount"]), 2)
        left_val = round(float(b["leftover_quantity"]), 2)
        waste_val = round(float(b["waste_quantity"]), 2)

        tot_prepared += prep_val
        tot_sold += sold_val
        tot_customers += cust_val
        tot_amount += amt_val
        tot_leftover += left_val
        tot_waste += waste_val

        rows.append(
            PeriodReportRow(
                period=period,
                quantity_prepared=prep_val,
                quantity_sold=sold_val,
                total_customers=cust_val,
                total_sales_amount=amt_val,
                leftover_quantity=left_val,
                waste_quantity=waste_val,
                waste_percentage=safe_waste_percentage(waste_val, prep_val),
            )
        )

    summary = ReportSummary(
        total_prepared=round(tot_prepared, 2),
        total_sold=round(tot_sold, 2),
        total_customers=tot_customers,
        total_sales_amount=round(tot_amount, 2),
        total_leftover=round(tot_leftover, 2),
        total_waste=round(tot_waste, 2),
        waste_percentage=safe_waste_percentage(tot_waste, tot_prepared),
    )

    return ReportOut(
        report_type=report_type,
        data_source=data_source,
        start_date=start_date.isoformat() if start_date else None,
        end_date=end_date.isoformat() if end_date else None,
        summary=summary,
        rows=rows,
    )
