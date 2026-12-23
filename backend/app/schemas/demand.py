"""Pydantic schemas for Smart Food Demand Prediction & Plate Calculator."""

from datetime import date as DateType, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

MealType = Literal["Breakfast", "Lunch", "Snacks", "Dinner"]
HistoricalPeriod = Literal[7, 15, 30]


class HistoricalSalesBarPoint(BaseModel):
    date: str
    quantity_sold: float
    customer_count: int
    demand_rate: float


class DemandForecastRequest(BaseModel):
    expected_people: int = Field(..., gt=0, le=100000, examples=[200])
    food_id: int = Field(..., gt=0, examples=[1])
    meal_type: MealType = Field(..., examples=["Lunch"])
    prediction_date: DateType = Field(..., examples=["2026-12-23"])
    historical_period: HistoricalPeriod = Field(default=30, examples=[30])
    planned_preparation: float | None = Field(
        default=None,
        ge=0,
        description="Optional planned plate count to compare against the recommended quantity.",
    )


class DemandForecastResponse(BaseModel):
    expected_people: int
    food_id: int
    food_item: str
    meal_type: MealType
    prediction_date: DateType
    historical_period: int
    historical_demand_rate: float | None = None
    base_plates: float | None = None
    recommended_plates: int | None = None
    calculation_method: str
    insufficient_data: bool = False
    warning: str | None = None
    records_analyzed: int = 0
    weekday_matched: bool = False
    average_daily_sales: float | None = None
    planned_preparation: float | None = None
    comparison_status: Literal["shortage", "surplus", "balanced"] | None = None
    comparison_diff: float | None = None
    comparison_message: str | None = None
    explanation: str
    historical_comparison: list[HistoricalSalesBarPoint] = Field(default_factory=list)


class HistoricalRateOut(BaseModel):
    food_id: int
    food_item: str
    meal_type: str
    historical_period: int
    historical_demand_rate: float | None = None
    average_daily_sales: float | None = None
    total_quantity_sold: float = 0.0
    total_customer_count: int = 0
    records_analyzed: int = 0
    weekday_matched: bool = False
    insufficient_data: bool = False
    calculation_method: str
    warning: str | None = None
    historical_comparison: list[HistoricalSalesBarPoint] = Field(default_factory=list)


class DemandSaveRequest(BaseModel):
    prediction_date: DateType
    food_id: int = Field(..., gt=0)
    meal_type: MealType
    expected_people: int = Field(..., gt=0, le=100000)
    historical_demand_rate: float = Field(..., gt=0, le=5.0)
    base_plates: float = Field(..., ge=0)
    recommended_plates: int = Field(..., ge=0)
    calculation_method: str = Field(..., min_length=1, max_length=80)


class DemandPredictionOut(BaseModel):
    id: int
    prediction_date: DateType
    food_id: int
    food_name: str | None = None
    meal_type: str
    expected_people: int
    historical_demand_rate: float
    buffer_percentage: float | None = None
    buffer_plates: float | None = None
    base_plates: float
    recommended_plates: int
    calculation_method: str
    model_version: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DemandBatchForecastRequest(BaseModel):
    expected_people: int = Field(..., gt=0, le=100000)
    food_ids: list[int] = Field(..., min_length=1, max_length=100)
    meal_type: MealType
    prediction_date: DateType
    historical_period: HistoricalPeriod = Field(default=30)
    planned_preparation: float | None = Field(default=None, ge=0)


class DemandBatchItemOut(BaseModel):
    food_id: int
    food_item: str
    meal_type: MealType
    predicted_demand: int | None = None
    ai_buffer_percentage: float | None = None
    buffer_quantity: float | None = None
    recommended_preparation_quantity: int | None = None
    buffer_method: str | None = None
    buffer_basis: str | None = None
    historical_demand_rate: float | None = None
    insufficient_data: bool = False
    status: str
    warning: str | None = None


class DemandBatchForecastResponse(BaseModel):
    expected_people: int
    prediction_date: DateType
    meal_type: MealType
    historical_period: int
    results: list[DemandBatchItemOut]
