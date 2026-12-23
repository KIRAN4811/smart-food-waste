"""Pydantic schemas for Food Waste Management."""

from datetime import date as DateType

from pydantic import BaseModel, ConfigDict, Field


class WasteBase(BaseModel):
    food_id: int = Field(..., gt=0, examples=[1])
    date: DateType = Field(..., examples=["2026-12-22"])
    leftover_quantity: float = Field(default=0.0, ge=0, examples=[15.0])
    waste_quantity: float = Field(default=0.0, ge=0, examples=[6.0])
    waste_reason: str = Field(..., min_length=1, max_length=255, examples=["Over preparation"])


class WasteCreate(WasteBase):
    """Schema used to record leftover and discarded food."""


class WasteUpdate(BaseModel):
    """Schema used to update an existing waste record."""

    food_id: int | None = Field(default=None, gt=0)
    date: DateType | None = None
    leftover_quantity: float | None = Field(default=None, ge=0)
    waste_quantity: float | None = Field(default=None, ge=0)
    waste_reason: str | None = Field(default=None, min_length=1, max_length=255)


class WasteOut(WasteBase):
    id: int
    food_name: str | None = None

    model_config = ConfigDict(from_attributes=True)


class MostWastedItem(BaseModel):
    food_id: int
    food_name: str
    total_leftover: float
    total_waste: float


class WasteSummaryOut(BaseModel):
    total_waste: float
    total_leftover: float
    daily_waste: float
    weekly_waste: float
    monthly_waste: float
    most_wasted_items: list[MostWastedItem]
