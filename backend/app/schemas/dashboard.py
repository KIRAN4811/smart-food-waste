"""Pydantic schemas for Overview Dashboard analytics."""

from pydantic import BaseModel


class DailySalesPoint(BaseModel):
    date: str
    quantity_sold: float
    total_amount: float
    customers: int


class WeeklyWastePoint(BaseModel):
    week: str
    leftover_quantity: float
    waste_quantity: float


class MonthlyWastePoint(BaseModel):
    month: str
    prepared_quantity: float
    sold_quantity: float
    waste_quantity: float
    waste_percentage: float


class FoodWasteComparisonPoint(BaseModel):
    food_id: int
    food_name: str
    prepared_quantity: float
    sold_quantity: float
    leftover_quantity: float
    waste_quantity: float


class RecentActivityItem(BaseModel):
    id: str
    type: str
    title: str
    detail: str
    date: str


class LowStockAlertItem(BaseModel):
    id: int
    item_name: str
    quantity: float
    unit: str
    stock_status: str
    expiry_date: str


class DashboardOut(BaseModel):
    total_food_prepared: float
    total_food_sold: float
    total_food_wasted: float
    total_leftover: float
    total_customers: int
    total_sales_amount: float
    food_waste_percentage: float
    total_inventory_items: int
    low_stock_count: int
    total_food_items: int
    historical_records_count: int
    data_source: str
    daily_sales_chart: list[DailySalesPoint]
    weekly_waste_chart: list[WeeklyWastePoint]
    monthly_waste_analysis: list[MonthlyWastePoint]
    food_waste_comparison: list[FoodWasteComparisonPoint]
    recent_activities: list[RecentActivityItem]
    low_stock_alerts: list[LowStockAlertItem]
