"""Pydantic schemas for Historical Data Management and CSV Upload."""

from datetime import date as DateType
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

MealType = Literal["Breakfast", "Lunch", "Snacks", "Dinner"]


class HistoricalDataBase(BaseModel):
    date: DateType = Field(..., examples=["2026-12-20"])
    food_id: int = Field(..., gt=0, examples=[1])
    meal_type: MealType = Field(..., examples=["Breakfast"])
    quantity_prepared: float = Field(..., ge=0, examples=[100.0])
    quantity_sold: float = Field(..., ge=0, examples=[88.0])
    customer_count: int = Field(default=0, ge=0, examples=[75])
    food_cost: float = Field(default=0.0, ge=0, examples=[1800.0])
    leftover_quantity: float = Field(default=0.0, ge=0, examples=[12.0])
    waste_quantity: float = Field(default=0.0, ge=0, examples=[4.0])


class HistoricalDataCreate(HistoricalDataBase):
    """Schema used when adding a historical record manually."""


class HistoricalDataUpdate(BaseModel):
    """Schema used when updating a historical record."""

    date: DateType | None = None
    food_id: int | None = Field(default=None, gt=0)
    meal_type: MealType | None = None
    quantity_prepared: float | None = Field(default=None, ge=0)
    quantity_sold: float | None = Field(default=None, ge=0)
    customer_count: int | None = Field(default=None, ge=0)
    food_cost: float | None = Field(default=None, ge=0)
    leftover_quantity: float | None = Field(default=None, ge=0)
    waste_quantity: float | None = Field(default=None, ge=0)


class HistoricalDataOut(HistoricalDataBase):
    id: int
    food_name: str | None = None
    day_of_week: str

    model_config = ConfigDict(from_attributes=True)


class CSVUploadError(BaseModel):
    row: int
    error: str


class CSVUploadResponse(BaseModel):
    message: str
    inserted_count: int
    skipped_count: int
    errors: list[CSVUploadError]
