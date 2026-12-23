"""User Profile and Authentication ORM model."""

from __future__ import annotations

from datetime import date as DateType, datetime
from typing import TYPE_CHECKING

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.organization import Organization


class User(Base):
    """Stores user profile, organization link, and secure authentication credentials."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    username: Mapped[str] = mapped_column(String(60), unique=True, nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(180), unique=True, nullable=False, index=True)
    phone: Mapped[str] = mapped_column(String(30), default="", nullable=False)
    gender: Mapped[str | None] = mapped_column(String(30), nullable=True)
    date_of_birth: Mapped[DateType | None] = mapped_column(Date, nullable=True)
    address: Mapped[str] = mapped_column(Text, default="", nullable=False)
    city: Mapped[str] = mapped_column(String(80), default="", nullable=False)
    state: Mapped[str] = mapped_column(String(80), default="", nullable=False)
    country: Mapped[str] = mapped_column(String(80), default="", nullable=False)

    organization_name: Mapped[str] = mapped_column(String(150), default="", nullable=False)
    organization_type: Mapped[str] = mapped_column(String(60), default="canteen", nullable=False)
    designation: Mapped[str] = mapped_column(String(100), default="", nullable=False)
    department: Mapped[str | None] = mapped_column(String(100), nullable=True)
    employee_id: Mapped[str | None] = mapped_column(String(60), nullable=True)

    profile_image: Mapped[str | None] = mapped_column(String(255), nullable=True)

    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(40), default="Administrator", nullable=False)
    account_status: Mapped[str] = mapped_column(String(30), default="Active", nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )
    last_login: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    organization: Mapped[Organization] = relationship(back_populates="users")

    def __repr__(self) -> str:
        return (
            f"<User(id={self.id}, org={self.organization_id}, username='{self.username}', "
            f"type='{self.organization_type}')>"
        )
