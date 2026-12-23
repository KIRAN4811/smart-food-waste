"""Historical food preparation, sales, cost, and waste records model."""

from __future__ import annotations

from datetime import date as DateType
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Date, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.food import Food


class HistoricalData(Base):
    """Stores combined historical daily records for analysis and CSV import/export."""

    __tablename__ = "historical_data"
    __table_args__ = (
        CheckConstraint("quantity_prepared >= 0", name="ck_history_prepared_non_negative"),
        CheckConstraint("quantity_sold >= 0", name="ck_history_sold_non_negative"),
        CheckConstraint("customer_count >= 0", name="ck_history_customers_non_negative"),
        CheckConstraint("food_cost >= 0", name="ck_history_cost_non_negative"),
        CheckConstraint("leftover_quantity >= 0", name="ck_history_leftover_non_negative"),
        CheckConstraint("waste_quantity >= 0", name="ck_history_waste_non_negative"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    date: Mapped[DateType] = mapped_column(Date, nullable=False, index=True)
    food_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("foods.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    meal_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    quantity_prepared: Mapped[float] = mapped_column(Float, nullable=False)
    quantity_sold: Mapped[float] = mapped_column(Float, nullable=False)
    customer_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    food_cost: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    leftover_quantity: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    waste_quantity: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)

    food: Mapped[Food] = relationship(back_populates="historical_records")

    def __repr__(self) -> str:
        return (
            f"<HistoricalData(id={self.id}, date={self.date}, food_id={self.food_id}, "
            f"meal_type='{self.meal_type}', waste={self.waste_quantity})>"
        )
