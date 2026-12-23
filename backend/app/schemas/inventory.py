"""Pydantic schemas for Inventory Management."""

from datetime import date as DateType
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

StockStatus = Literal["In Stock", "Low Stock", "Out of Stock", "Expired"]


class InventoryBase(BaseModel):
    item_name: str = Field(..., min_length=1, max_length=120, examples=["Basmati Rice"])
    quantity: float = Field(..., ge=0, examples=[25.0])
    unit: str = Field(..., min_length=1, max_length=30, examples=["kg"])
    purchase_date: DateType = Field(..., examples=["2026-12-15"])
    expiry_date: DateType = Field(..., examples=["2027-06-15"])
    stock_status: StockStatus | None = Field(default=None, examples=["In Stock"])
    supplier_name: str | None = Field(default=None, max_length=120, examples=["Fresh Farms Wholesale"])
    damaged_quantity: float = Field(default=0.0, ge=0, examples=[0.0])

    @model_validator(mode="after")
    def validate_dates(self):
        if self.expiry_date < self.purchase_date:
            raise ValueError("expiry_date cannot be earlier than purchase_date.")
        return self


class InventoryCreate(InventoryBase):
    """Schema used to create an inventory item. stock_status is auto-derived when omitted."""


class InventoryUpdate(BaseModel):
    """Schema used to update an inventory record."""

    item_name: str | None = Field(default=None, min_length=1, max_length=120)
    quantity: float | None = Field(default=None, ge=0)
    unit: str | None = Field(default=None, min_length=1, max_length=30)
    purchase_date: DateType | None = None
    expiry_date: DateType | None = None
    stock_status: StockStatus | None = None
    supplier_name: str | None = Field(default=None, max_length=120)
    damaged_quantity: float | None = Field(default=None, ge=0)


class InventoryOut(BaseModel):
    id: int
    item_name: str
    quantity: float
    unit: str
    purchase_date: DateType
    expiry_date: DateType
    stock_status: str
    supplier_name: str | None = None
    damaged_quantity: float = 0.0

    model_config = ConfigDict(from_attributes=True)
