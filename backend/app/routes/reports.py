"""Reports API routes (scoped per organization, JSON or CSV download)."""

from datetime import date as DateType
from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Inventory, User
from app.schemas.reports import ReportOut
from app.services.auth_service import get_current_user
from app.services.common import csv_streaming_response
from app.services.report_service import build_period_report

router = APIRouter(prefix="/api/reports", tags=["Reports"])

REPORT_CSV_FIELDS = [
    "period",
    "quantity_prepared",
    "quantity_sold",
    "total_customers",
    "total_sales_amount",
    "leftover_quantity",
    "waste_quantity",
    "waste_percentage",
]


def _maybe_csv(report: ReportOut, output_format: str):
    if output_format == "csv":
        return csv_streaming_response(
            filename=f"{report.report_type}_report.csv",
            fieldnames=REPORT_CSV_FIELDS,
            rows=[row.model_dump() for row in report.rows],
        )
    return report


@router.get("/daily", response_model=ReportOut, summary="Daily report")
def daily_report(
    start_date: DateType | None = Query(default=None),
    end_date: DateType | None = Query(default=None),
    format: Literal["json", "csv"] = Query(default="json"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = build_period_report(db, "daily", current_user.organization_id, start_date, end_date)
    return _maybe_csv(report, format)


@router.get("/weekly", response_model=ReportOut, summary="Weekly report")
def weekly_report(
    start_date: DateType | None = Query(default=None),
    end_date: DateType | None = Query(default=None),
    format: Literal["json", "csv"] = Query(default="json"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = build_period_report(db, "weekly", current_user.organization_id, start_date, end_date)
    return _maybe_csv(report, format)


@router.get("/monthly", response_model=ReportOut, summary="Monthly report")
def monthly_report(
    start_date: DateType | None = Query(default=None),
    end_date: DateType | None = Query(default=None),
    format: Literal["json", "csv"] = Query(default="json"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = build_period_report(db, "monthly", current_user.organization_id, start_date, end_date)
    return _maybe_csv(report, format)


@router.get("/inventory", summary="Inventory stock report (JSON or CSV download)")
def inventory_report(
    format: Literal["json", "csv"] = Query(default="json"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = db.scalars(
        select(Inventory)
        .where(Inventory.organization_id == current_user.organization_id)
        .order_by(Inventory.expiry_date.asc())
    ).all()
    rows = [
        {
            "id": item.id,
            "item_name": item.item_name,
            "quantity": item.quantity,
            "unit": item.unit,
            "purchase_date": item.purchase_date.isoformat(),
            "expiry_date": item.expiry_date.isoformat(),
            "stock_status": item.stock_status,
            "supplier_name": item.supplier_name or "",
            "damaged_quantity": item.damaged_quantity,
        }
        for item in items
    ]
    if format == "csv":
        return csv_streaming_response(
            filename="inventory_report.csv",
            fieldnames=[
                "id",
                "item_name",
                "quantity",
                "unit",
                "purchase_date",
                "expiry_date",
                "stock_status",
                "supplier_name",
                "damaged_quantity",
            ],
            rows=rows,
        )
    return {
        "report_type": "inventory",
        "total_items": len(rows),
        "low_stock_count": sum(1 for r in rows if r["stock_status"] in {"Low Stock", "Out of Stock", "Expired"}),
        "rows": rows,
    }
