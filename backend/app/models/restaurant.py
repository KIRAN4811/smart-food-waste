"""Restaurant-specific SQLAlchemy ORM models (orders, order items, ingredients, kitchen prep)."""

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


class CustomerOrder(Base):
    """Multi-item restaurant customer order scoped to a restaurant organization."""

    __tablename__ = "customer_orders"
    __table_args__ = (
        CheckConstraint("total_amount >= 0", name="ck_customer_orders_total_non_negative"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    customer_name: Mapped[str] = mapped_column(String(120), nullable=False, default="Walk-in Guest")
    customer_phone: Mapped[str | None] = mapped_column(String(40), nullable=True)
    channel: Mapped[str] = mapped_column(String(40), nullable=False, default="Dine-In")
    order_date: Mapped[DateType] = mapped_column(Date, nullable=False, index=True)
    order_status: Mapped[str] = mapped_column(String(40), nullable=False, default="Pending", index=True)
    total_amount: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    synced_to_sales: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())

    items: Mapped[list[OrderItem]] = relationship(
        back_populates="order",
        cascade="all, delete-orphan",
    )


class OrderItem(Base):
    """Line item belonging to a restaurant CustomerOrder."""

    __tablename__ = "order_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_order_items_qty_positive"),
        CheckConstraint("unit_price >= 0", name="ck_order_items_price_non_negative"),
        CheckConstraint("subtotal >= 0", name="ck_order_items_subtotal_non_negative"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    order_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("customer_orders.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    food_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("foods.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    item_name: Mapped[str] = mapped_column(String(120), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    unit_price: Mapped[float] = mapped_column(Float, nullable=False)
    subtotal: Mapped[float] = mapped_column(Float, nullable=False)

    order: Mapped[CustomerOrder] = relationship(back_populates="items")


class Ingredient(Base):
    """Raw kitchen ingredient stock tracked per restaurant organization."""

    __tablename__ = "ingredients"
    __table_args__ = (
        CheckConstraint("available_quantity >= 0", name="ck_ingredients_qty_non_negative"),
        CheckConstraint("minimum_stock_level >= 0", name="ck_ingredients_min_non_negative"),
        UniqueConstraint("organization_id", "name", name="uq_ingredients_org_name"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    unit: Mapped[str] = mapped_column(String(30), nullable=False, default="kg")
    available_quantity: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    minimum_stock_level: Mapped[float] = mapped_column(Float, nullable=False, default=5.0)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    movements: Mapped[list[IngredientMovement]] = relationship(
        back_populates="ingredient",
        cascade="all, delete-orphan",
    )


class IngredientMovement(Base):
    """Audit log of stock received or kitchen usage for an Ingredient."""

    __tablename__ = "ingredient_movements"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_ingredient_movements_qty_positive"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    ingredient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("ingredients.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    movement_type: Mapped[str] = mapped_column(String(20), nullable=False)  # received | used
    quantity: Mapped[float] = mapped_column(Float, nullable=False)
    note: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())

    ingredient: Mapped[Ingredient] = relationship(back_populates="movements")


class KitchenPreparation(Base):
    """AI-linked kitchen preparation recommendations saved per restaurant organization."""

    __tablename__ = "kitchen_preparations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    food_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("foods.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    food_name: Mapped[str] = mapped_column(String(120), nullable=False)
    prediction_date: Mapped[DateType] = mapped_column(Date, nullable=False, index=True)
    meal_type: Mapped[str] = mapped_column(String(40), nullable=False, default="Lunch")
    estimated_customers: Mapped[int] = mapped_column(Integer, nullable=False)
    predicted_demand: Mapped[int] = mapped_column(Integer, nullable=False)
    ai_buffer_percentage: Mapped[float] = mapped_column(Float, nullable=False)
    buffer_quantity: Mapped[float] = mapped_column(Float, nullable=False)
    recommended_preparation: Mapped[int] = mapped_column(Integer, nullable=False)
    model_version: Mapped[str | None] = mapped_column(String(40), nullable=True)
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="Planned")
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
