"""Pydantic schemas for Food Preparation Management."""

from datetime import date as DateType
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

MealType = Literal["Breakfast", "Lunch", "Snacks", "Dinner"]


class PreparationBase(BaseModel):
    food_id: int = Field(..., gt=0, examples=[1])
    date: DateType = Field(..., examples=["2026-12-22"])
    quantity_prepared: float = Field(..., gt=0, examples=[120.0])
    meal_type: MealType = Field(..., examples=["Breakfast"])


class PreparationCreate(PreparationBase):
    """Schema used to record daily food preparation."""


class PreparationUpdate(BaseModel):
    """Schema used to update an existing preparation record."""

    food_id: int | None = Field(default=None, gt=0)
    date: DateType | None = None
    quantity_prepared: float | None = Field(default=None, gt=0)
    meal_type: MealType | None = None


class PreparationOut(PreparationBase):
    id: int
    food_name: str | None = None

    model_config = ConfigDict(from_attributes=True)
