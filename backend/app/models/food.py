"""Food item / product master model (scoped per organization)."""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.demand_prediction import DemandPrediction
    from app.models.historical_data import HistoricalData
    from app.models.preparation import Preparation
    from app.models.sales import Sales
    from app.models.waste import Waste


class Food(Base):
    """Stores menu items or retail products scoped to one organization."""

    __tablename__ = "foods"
    __table_args__ = (
        CheckConstraint("price >= 0", name="ck_foods_price_non_negative"),
        UniqueConstraint("organization_id", "name", name="uq_foods_org_name"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    price: Mapped[float] = mapped_column(Float, nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    status: Mapped[str] = mapped_column(String(40), default="Available", nullable=False, index=True)

    preparations: Mapped[list[Preparation]] = relationship(
        back_populates="food",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    sales: Mapped[list[Sales]] = relationship(
        back_populates="food",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    waste_records: Mapped[list[Waste]] = relationship(
        back_populates="food",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    historical_records: Mapped[list[HistoricalData]] = relationship(
        back_populates="food",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    demand_predictions: Mapped[list[DemandPrediction]] = relationship(
        back_populates="food",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    def __repr__(self) -> str:
        return (
            f"<Food(id={self.id}, org={self.organization_id}, "
            f"name='{self.name}', category='{self.category}', status='{self.status}')>"
        )
