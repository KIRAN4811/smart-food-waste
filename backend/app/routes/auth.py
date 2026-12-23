"""Authentication API routes (multi-portal registration, email/password login, logout)."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Organization, User
from app.schemas.user import LoginRequest, RegisterRequest, TokenResponse, UserProfileOut
from app.services.auth_service import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new organization account and user",
)
def register_user(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.scalar(
        select(User).where(
            or_(
                func.lower(User.email) == payload.email.lower(),
                func.lower(User.username) == payload.username.lower(),
            )
        )
    )
    if existing:
        conflict_field = "email" if existing.email.lower() == payload.email.lower() else "username"
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"An account with that {conflict_field} already exists.",
        )

    # Create a dedicated organization tenant for this account
    org = Organization(
        name=payload.organization_name.strip(),
        organization_type=payload.organization_type,
        resident_count=0,
    )
    db.add(org)
    db.flush()

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    user = User(
        organization_id=org.id,
        full_name=payload.full_name.strip(),
        username=payload.username.lower(),
        email=payload.email.lower(),
        phone=payload.phone.strip(),
        organization_name=org.name,
        organization_type=org.organization_type,
        designation=payload.designation.strip(),
        password_hash=hash_password(payload.password),
        role="Administrator",
        account_status="Active",
        last_login=now,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.username)
    return TokenResponse(
        access_token=token,
        portal=user.organization_type,
        user=UserProfileOut.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse, summary="Authenticate with email/username and password")
def login_user(payload: LoginRequest, db: Session = Depends(get_db)):
    identifier = payload.email.strip().lower()
    user = db.scalar(
        select(User).where(
            or_(func.lower(User.email) == identifier, func.lower(User.username) == identifier)
        )
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/username or password.",
        )
    if user.account_status.lower() != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is inactive. Please contact an administrator.",
        )

    user.last_login = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.username)
    return TokenResponse(
        access_token=token,
        portal=user.organization_type,
        user=UserProfileOut.model_validate(user),
    )


@router.post("/logout", summary="Log out current session")
def logout_user(_current_user: User = Depends(get_current_user)):
    """JWTs are stateless; clients clear their stored token upon confirmation."""
    return {"message": "Logged out successfully."}


@router.get("/me", response_model=UserProfileOut, summary="Get authenticated user info")
def get_me(current_user: User = Depends(get_current_user)):
    return UserProfileOut.model_validate(current_user)
