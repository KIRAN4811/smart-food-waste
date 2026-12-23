"""Demand prediction history model."""

from __future__ import annotations

from datetime import date as DateType, datetime
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Date, DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.food import Food


class DemandPrediction(Base):
    """Stores saved food demand calculations and plate recommendations."""

    __tablename__ = "demand_predictions"
    __table_args__ = (
        CheckConstraint("expected_people > 0", name="ck_demand_expected_people_positive"),
        CheckConstraint("historical_demand_rate >= 0", name="ck_demand_rate_non_negative"),
        CheckConstraint(
            "buffer_percentage >= 0 AND buffer_percentage <= 50",
            name="ck_demand_buffer_range",
        ),
        CheckConstraint("base_plates >= 0", name="ck_demand_base_non_negative"),
        CheckConstraint("buffer_plates >= 0", name="ck_demand_buffer_non_negative"),
        CheckConstraint("recommended_plates >= 0", name="ck_demand_recommended_non_negative"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    prediction_date: Mapped[DateType] = mapped_column(Date, nullable=False, index=True)
    food_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("foods.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    meal_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    expected_people: Mapped[int] = mapped_column(Integer, nullable=False)
    historical_demand_rate: Mapped[float] = mapped_column(Float, nullable=False)
    buffer_percentage: Mapped[float] = mapped_column(Float, nullable=False)
    base_plates: Mapped[float] = mapped_column(Float, nullable=False)
    buffer_plates: Mapped[float] = mapped_column(Float, nullable=False)
    recommended_plates: Mapped[int] = mapped_column(Integer, nullable=False)
    calculation_method: Mapped[str] = mapped_column(String(80), nullable=False)
    model_version: Mapped[str | None] = mapped_column(String(40), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        server_default=func.now(),
    )

    food: Mapped[Food] = relationship(back_populates="demand_predictions")

    def __repr__(self) -> str:
        return (
            f"<DemandPrediction(id={self.id}, food_id={self.food_id}, date={self.prediction_date}, "
            f"people={self.expected_people}, recommended={self.recommended_plates})>"
        )
