"""Kitchen inventory and raw ingredient stock model."""

from datetime import date as DateType

from sqlalchemy import CheckConstraint, Date, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Inventory(Base):
    """Tracks raw materials and pantry stock with purchase, expiry, and status details."""

    __tablename__ = "inventory"
    __table_args__ = (
        CheckConstraint("quantity >= 0", name="ck_inventory_qty_non_negative"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    item_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    quantity: Mapped[float] = mapped_column(Float, nullable=False)
    unit: Mapped[str] = mapped_column(String(30), nullable=False)
    purchase_date: Mapped[DateType] = mapped_column(Date, nullable=False, index=True)
    expiry_date: Mapped[DateType] = mapped_column(Date, nullable=False, index=True)
    stock_status: Mapped[str] = mapped_column(String(40), nullable=False, default="In Stock", index=True)
    supplier_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    damaged_quantity: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)

    def __repr__(self) -> str:
        return (
            f"<Inventory(id={self.id}, item_name='{self.item_name}', "
            f"qty={self.quantity} {self.unit}, status='{self.stock_status}')>"
        )
