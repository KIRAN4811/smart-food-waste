"""Retailer-specific SQLAlchemy ORM models (products, batches, movements, predictions)."""

from __future__ import annotations

from datetime import date as DateType, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class RetailerProduct(Base):
    """Grocery retailer SKU catalog (seeded from exact 48 dataset products PRD_001..PRD_048)."""

    __tablename__ = "retailer_products"
    __table_args__ = (
        CheckConstraint("minimum_stock_level >= 0", name="ck_retailer_products_min_non_negative"),
        UniqueConstraint("organization_id", "product_code", name="uq_retailer_products_org_code"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    product_code: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    unit: Mapped[str] = mapped_column(String(30), nullable=False)
    minimum_stock_level: Mapped[float] = mapped_column(Float, nullable=False, default=10.0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())

    batches: Mapped[list[RetailerBatch]] = relationship(
        back_populates="product",
        cascade="all, delete-orphan",
    )


class RetailerBatch(Base):
    """Per-batch grocery stock tracking with expiry dates."""

    __tablename__ = "retailer_batches"
    __table_args__ = (
        CheckConstraint("quantity >= 0", name="ck_retailer_batches_qty_non_negative"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    product_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("retailer_products.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    batch_code: Mapped[str] = mapped_column(String(60), nullable=False)
    quantity: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    received_date: Mapped[DateType] = mapped_column(Date, nullable=False)
    expiry_date: Mapped[DateType] = mapped_column(Date, nullable=False, index=True)
    supplier_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())

    product: Mapped[RetailerProduct] = relationship(back_populates="batches")


class RetailerStockMovement(Base):
    """Audit log of stock received, sold, adjusted, or discarded."""

    __tablename__ = "retailer_stock_movements"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    product_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("retailer_products.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    movement_type: Mapped[str] = mapped_column(String(30), nullable=False)  # received|sold|adjustment|discarded
    quantity: Mapped[float] = mapped_column(Float, nullable=False)
    note: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())


class RetailerPrediction(Base):
    """Saved grocery product purchasing recommendations (distinct from food preparation)."""

    __tablename__ = "retailer_predictions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    product_code: Mapped[str | None] = mapped_column(String(30), nullable=True)
    product_name: Mapped[str] = mapped_column(String(120), nullable=False)
    unit: Mapped[str] = mapped_column(String(30), nullable=False)
    prediction_date: Mapped[DateType] = mapped_column(Date, nullable=False, index=True)
    expected_customers: Mapped[int] = mapped_column(Integer, nullable=False)
    predicted_demand: Mapped[int] = mapped_column(Integer, nullable=False)
    ai_buffer_percentage: Mapped[float] = mapped_column(Float, nullable=False)
    buffer_quantity: Mapped[float] = mapped_column(Float, nullable=False)
    recommended_purchase: Mapped[int] = mapped_column(Integer, nullable=False)
    model_version: Mapped[str | None] = mapped_column(String(40), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
