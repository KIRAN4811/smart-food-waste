"""Protected FastAPI routes for the SmartFood AI Assistant."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import delete, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.ai_assistant.assistant_service import process_chat_message
from app.ai_assistant.prompts import get_suggestions_for_portal
from app.ai_assistant.response_generator import get_groq_config
from app.database import check_db_connection, get_db
from app.models import ChatHistory, User
from app.schemas.chat import (
    AIStatusResponse,
    ChatHistoryItem,
    ChatRequest,
    ChatResponse,
    SuggestionsResponse,
)
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/api/ai", tags=["AI Assistant"])


@router.get("/status", response_model=AIStatusResponse, summary="Check DB and Groq AI status")
def ai_status(current_user: User = Depends(get_current_user)):
    db_info = check_db_connection()
    api_key, model = get_groq_config()
    llm_ok = bool(api_key)
    if not db_info["connected"]:
        msg = "Database is currently unavailable."
    elif llm_ok:
        msg = "Connected to database and Groq API is configured."
    else:
        msg = "Connected to database. Groq API key not set — returning verified database summaries."
    return AIStatusResponse(
        status="ok" if db_info["connected"] else "degraded",
        portal=current_user.organization_type,
        organization_name=current_user.organization_name,
        database_connected=bool(db_info["connected"]),
        database_dialect=str(db_info["dialect"]),
        llm_configured=llm_ok,
        llm_model=model,
        message=msg,
    )


@router.get("/suggestions", response_model=SuggestionsResponse, summary="Portal-specific suggested questions")
def ai_suggestions(current_user: User = Depends(get_current_user)):
    return SuggestionsResponse(
        portal=current_user.organization_type,
        suggestions=get_suggestions_for_portal(current_user.organization_type),
    )


@router.post("/chat", response_model=ChatResponse, summary="Ask the database-connected AI Assistant")
def ai_chat(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return process_chat_message(
            db=db,
            current_user=current_user,
            message=payload.message.strip(),
            session_id=payload.session_id,
        )
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database is temporarily unavailable. Please try again later.",
        )


@router.get("/history", response_model=list[ChatHistoryItem], summary="Load current user's chat history")
def ai_history(
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = db.scalars(
        select(ChatHistory)
        .where(
            ChatHistory.user_id == current_user.id,
            ChatHistory.portal_id == current_user.organization_id,
        )
        .order_by(ChatHistory.id.asc())
        .limit(limit)
    ).all()
    return [ChatHistoryItem.model_validate(r) for r in rows]


@router.delete("/history", summary="Clear current user's chat history")
def clear_ai_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = db.execute(
        delete(ChatHistory).where(
            ChatHistory.user_id == current_user.id,
            ChatHistory.portal_id == current_user.organization_id,
        )
    )
    db.commit()
    return {"message": "Conversation history cleared.", "deleted_count": result.rowcount or 0}
