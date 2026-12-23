"""Daily food sales model."""

from __future__ import annotations

from datetime import date as DateType
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Date, Float, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.food import Food


class Sales(Base):
    """Records daily food sales, customer count, and total revenue."""

    __tablename__ = "sales"
    __table_args__ = (
        CheckConstraint("quantity_sold >= 0", name="ck_sales_qty_non_negative"),
        CheckConstraint("customer_count >= 0", name="ck_sales_customers_non_negative"),
        CheckConstraint("total_amount >= 0", name="ck_sales_total_non_negative"),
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
    quantity_sold: Mapped[float] = mapped_column(Float, nullable=False)
    customer_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_amount: Mapped[float] = mapped_column(Float, nullable=False)

    food: Mapped[Food] = relationship(back_populates="sales")

    def __repr__(self) -> str:
        return (
            f"<Sales(id={self.id}, food_id={self.food_id}, date={self.date}, "
            f"sold={self.quantity_sold}, total={self.total_amount})>"
        )
