"""Orchestration service connecting intent detection, DB queries, Groq LLM, and ChatHistory."""

from sqlalchemy.orm import Session

from app.ai_assistant.database_queries import run_intent_query
from app.ai_assistant.intent_detection import detect_intent
from app.ai_assistant.response_generator import generate_answer
from app.models import ChatHistory, User
from app.schemas.chat import ChatResponse

EMPTY_DB_MESSAGE = (
    "I couldn't find enough information in your database to answer this question. "
    "Please add the required records first."
)


def process_chat_message(
    db: Session,
    current_user: User,
    message: str,
    session_id: str = "default",
) -> ChatResponse:
    """Process one chat message strictly inside the authenticated user's portal."""
    portal_type = current_user.organization_type
    portal_id = current_user.organization_id

    detected = detect_intent(message, portal_type)

    # Strict cross-portal denial — never queries another portal's records
    if detected.name == "cross_portal_denied":
        answer = (
            f"Access denied: Your account belongs to the **{portal_type.capitalize()}** portal, "
            f"so I cannot access **{detected.denied_portal}** records."
        )
        record = ChatHistory(
            user_id=current_user.id,
            portal_id=portal_id,
            portal_type=portal_type,
            session_id=session_id,
            message=message,
            response=answer,
            intent=detected.name,
            source="security_guard",
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        return ChatResponse(
            success=False,
            answer=answer,
            source="security_guard",
            portal=portal_type,
            intent=detected.name,
            llm_used=False,
            llm_status="skipped",
            history_id=record.id,
        )

    source, query_data = run_intent_query(
        db=db,
        intent=detected.name,
        organization_id=portal_id,
        portal_type=portal_type,
    )

    if source == "empty":
        answer = EMPTY_DB_MESSAGE
        llm_used = False
        llm_status = "skipped_empty_db"
    else:
        answer, llm_used, llm_status = generate_answer(
            question=message,
            portal_type=portal_type,
            intent=detected.name,
            data=query_data,
        )

    record = ChatHistory(
        user_id=current_user.id,
        portal_id=portal_id,
        portal_type=portal_type,
        session_id=session_id,
        message=message,
        response=answer,
        intent=detected.name,
        source=source,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return ChatResponse(
        success=True,
        answer=answer,
        source=source,
        portal=portal_type,
        intent=detected.name,
        llm_used=llm_used,
        llm_status=llm_status,
        data=query_data if source == "database" else None,
        history_id=record.id,
    )
