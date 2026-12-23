"""Persistent chat history model scoped strictly to user and organization portal."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class ChatHistory(Base):
    """Stores user questions and AI assistant responses separated by user & portal."""

    __tablename__ = "chat_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    portal_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    portal_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    session_id: Mapped[str] = mapped_column(String(80), nullable=False, default="default", index=True)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    response: Mapped[str] = mapped_column(Text, nullable=False)
    intent: Mapped[str] = mapped_column(String(60), nullable=False, default="overview")
    source: Mapped[str] = mapped_column(String(40), nullable=False, default="database")
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        server_default=func.now(),
        index=True,
    )

    def __repr__(self) -> str:
        return (
            f"<ChatHistory(id={self.id}, user_id={self.user_id}, "
            f"portal_id={self.portal_id}, intent='{self.intent}')>"
        )
