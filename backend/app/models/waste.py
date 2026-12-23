"""Food waste and leftover tracking model."""

from __future__ import annotations

from datetime import date as DateType
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Date, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.food import Food


class Waste(Base):
    """Records leftover and discarded food quantities along with the waste reason."""

    __tablename__ = "waste"
    __table_args__ = (
        CheckConstraint("leftover_quantity >= 0", name="ck_waste_leftover_non_negative"),
        CheckConstraint("waste_quantity >= 0", name="ck_waste_qty_non_negative"),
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
    leftover_quantity: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    waste_quantity: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    waste_reason: Mapped[str] = mapped_column(String(255), nullable=False, default="Unspecified")

    food: Mapped[Food] = relationship(back_populates="waste_records")

    def __repr__(self) -> str:
        return (
            f"<Waste(id={self.id}, food_id={self.food_id}, date={self.date}, "
            f"leftover={self.leftover_quantity}, waste={self.waste_quantity})>"
        )
