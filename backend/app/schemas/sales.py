"""Pydantic schemas for Food Sales Management."""

from datetime import date as DateType

from pydantic import BaseModel, ConfigDict, Field


class SalesBase(BaseModel):
    food_id: int = Field(..., gt=0, examples=[1])
    date: DateType = Field(..., examples=["2026-12-22"])
    quantity_sold: float = Field(..., ge=0, examples=[95.0])
    customer_count: int = Field(default=0, ge=0, examples=[80])


class SalesCreate(SalesBase):
    """Schema used to record daily sales. total_amount is auto-calculated from food price when omitted."""

    total_amount: float | None = Field(default=None, ge=0, examples=[2850.0])


class SalesUpdate(BaseModel):
    """Schema used to update a sales record."""

    food_id: int | None = Field(default=None, gt=0)
    date: DateType | None = None
    quantity_sold: float | None = Field(default=None, ge=0)
    customer_count: int | None = Field(default=None, ge=0)
    total_amount: float | None = Field(default=None, ge=0)


class SalesOut(SalesBase):
    id: int
    total_amount: float
    food_name: str | None = None
    food_price: float | None = None

    model_config = ConfigDict(from_attributes=True)
