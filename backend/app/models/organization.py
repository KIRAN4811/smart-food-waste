"""Organization model supporting multi-portal tenant isolation."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, DateTime, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.user import User

VALID_ORG_TYPES = ("canteen", "hostel", "restaurant", "retailer")

ORG_TYPE_ALIASES = {
    "canteen": "canteen",
    "college canteen": "canteen",
    "college / school canteen": "canteen",
    "school canteen": "canteen",
    "hostel": "hostel",
    "college hostel": "hostel",
    "university hostel": "hostel",
    "restaurant": "restaurant",
    "restaurant / hotel": "restaurant",
    "hotel": "restaurant",
    "retailer": "retailer",
    "retailer / grocery store": "retailer",
    "grocery store": "retailer",
    "supermarket": "retailer",
}


def normalize_organization_type(value: str | None) -> str:
    """Map display labels or raw values to canonical portal keys."""
    cleaned = (value or "").strip().lower()
    if cleaned in ORG_TYPE_ALIASES:
        return ORG_TYPE_ALIASES[cleaned]
    raise ValueError(
        "Invalid organization_type. Choose one of: canteen, hostel, restaurant, retailer."
    )


class Organization(Base):
    """Represents a single canteen, hostel, restaurant, or retailer tenant."""

    __tablename__ = "organizations"
    __table_args__ = (
        CheckConstraint("resident_count >= 0", name="ck_organizations_residents_non_negative"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    organization_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    resident_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())

    users: Mapped[list[User]] = relationship(back_populates="organization")

    def __repr__(self) -> str:
        return (
            f"<Organization(id={self.id}, name='{self.name}', "
            f"type='{self.organization_type}')>"
        )
