"""Pydantic schemas for the database-connected SmartFood AI Assistant."""

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000, description="User natural-language question")
    session_id: str = Field(default="default", min_length=1, max_length=80)


class ChatResponse(BaseModel):
    success: bool
    answer: str
    source: str
    portal: str
    intent: str
    llm_used: bool = False
    llm_status: str = "unavailable"
    data: dict[str, Any] | None = None
    history_id: int | None = None


class ChatHistoryItem(BaseModel):
    id: int
    session_id: str
    portal_type: str
    message: str
    response: str
    intent: str
    source: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SuggestionsResponse(BaseModel):
    portal: str
    suggestions: list[str]


class AIStatusResponse(BaseModel):
    status: str
    portal: str
    organization_name: str
    database_connected: bool
    database_dialect: str
    llm_provider: str = "groq"
    llm_configured: bool
    llm_model: str
    message: str
