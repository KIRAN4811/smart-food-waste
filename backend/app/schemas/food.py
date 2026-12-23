"""Pydantic schemas for Food Management."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

FoodStatus = Literal["Available", "Unavailable"]


class FoodBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120, examples=["Masala Dosa"])
    category: str = Field(..., min_length=1, max_length=80, examples=["Breakfast"])
    price: float = Field(..., ge=0, examples=[55.0])
    description: str = Field(default="", max_length=500, examples=["Crispy dosa with potato filling."])
    status: FoodStatus = Field(default="Available", examples=["Available"])


class FoodCreate(FoodBase):
    """Schema used when creating a new food item."""


class FoodUpdate(BaseModel):
    """Schema used when updating an existing food item."""

    name: str | None = Field(default=None, min_length=1, max_length=120)
    category: str | None = Field(default=None, min_length=1, max_length=80)
    price: float | None = Field(default=None, ge=0)
    description: str | None = Field(default=None, max_length=500)
    status: FoodStatus | None = None


class FoodOut(FoodBase):
    id: int

    model_config = ConfigDict(from_attributes=True)
