"""Daily food preparation model."""

from __future__ import annotations

from datetime import date as DateType
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Date, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.food import Food


class Preparation(Base):
    """Records how much of each food item was prepared on a given date and meal."""

    __tablename__ = "preparation"
    __table_args__ = (
        CheckConstraint("quantity_prepared >= 0", name="ck_preparation_qty_non_negative"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    food_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("foods.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    date: Mapped[DateType] = mapped_column(Date, nullable=False, index=True)
    quantity_prepared: Mapped[float] = mapped_column(Float, nullable=False)
    meal_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)

    food: Mapped[Food] = relationship(back_populates="preparations")

    def __repr__(self) -> str:
        return (
            f"<Preparation(id={self.id}, food_id={self.food_id}, date={self.date}, "
            f"qty={self.quantity_prepared}, meal_type='{self.meal_type}')>"
        )
