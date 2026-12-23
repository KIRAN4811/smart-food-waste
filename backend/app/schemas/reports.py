"""Pydantic schemas for Daily, Weekly, and Monthly reports."""

from pydantic import BaseModel


class PeriodReportRow(BaseModel):
    period: str
    quantity_prepared: float
    quantity_sold: float
    total_customers: int
    total_sales_amount: float
    leftover_quantity: float
    waste_quantity: float
    waste_percentage: float


class ReportSummary(BaseModel):
    total_prepared: float
    total_sold: float
    total_customers: int
    total_sales_amount: float
    total_leftover: float
    total_waste: float
    waste_percentage: float


class ReportOut(BaseModel):
    report_type: str
    data_source: str
    start_date: str | None = None
    end_date: str | None = None
    summary: ReportSummary
    rows: list[PeriodReportRow]
