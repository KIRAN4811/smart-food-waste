"""Protected User Profile & Account Management API routes."""

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Organization, User
from app.schemas.user import ChangePasswordRequest, ProfileUpdateRequest, UserProfileOut
from app.services.auth_service import (
    get_current_user,
    hash_password,
    remove_avatar_file,
    save_avatar_file,
    verify_password,
)

router = APIRouter(prefix="/api/profile", tags=["Profile"])


@router.get("", response_model=UserProfileOut, summary="Get the logged-in user's profile")
def get_profile(current_user: User = Depends(get_current_user)):
    return UserProfileOut.model_validate(current_user)


@router.put("", response_model=UserProfileOut, summary="Update personal and organization profile details")
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    updates = payload.model_dump(exclude_unset=True)

    if "username" in updates and updates["username"] is not None:
        dup_user = db.scalar(
            select(User).where(
                func.lower(User.username) == updates["username"].lower(),
                User.id != current_user.id,
            )
        )
        if dup_user:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="That username is already taken.",
            )

    if "email" in updates and updates["email"] is not None:
        dup_email = db.scalar(
            select(User).where(
                func.lower(User.email) == updates["email"].lower(),
                User.id != current_user.id,
            )
        )
        if dup_email:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="That email address is already in use.",
            )

    editable_fields = (
        "full_name",
        "username",
        "email",
        "phone",
        "gender",
        "date_of_birth",
        "address",
        "city",
        "state",
        "country",
        "organization_name",
        "designation",
        "department",
        "employee_id",
    )
    for field in editable_fields:
        if field in updates:
            val = updates[field]
            if isinstance(val, str):
                val = val.strip()
            setattr(current_user, field, val)

    if "organization_name" in updates and updates["organization_name"]:
        org = db.get(Organization, current_user.organization_id)
        if org:
            org.name = updates["organization_name"].strip()

    db.commit()
    db.refresh(current_user)
    return UserProfileOut.model_validate(current_user)


@router.post("/upload-image", response_model=UserProfileOut, summary="Upload or replace profile picture")
async def upload_profile_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    new_path = await save_avatar_file(file)
    old_path = current_user.profile_image
    current_user.profile_image = new_path
    db.commit()
    db.refresh(current_user)
    remove_avatar_file(old_path)
    return UserProfileOut.model_validate(current_user)


@router.delete("/image", response_model=UserProfileOut, summary="Remove profile picture")
def delete_profile_image(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    old_path = current_user.profile_image
    current_user.profile_image = None
    db.commit()
    db.refresh(current_user)
    remove_avatar_file(old_path)
    return UserProfileOut.model_validate(current_user)


@router.put("/change-password", summary="Change the logged-in user's password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    if verify_password(payload.new_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from your current password.",
        )

    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password changed successfully."}


@router.delete("/account", summary="Permanently delete the logged-in user's account")
def delete_account(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    old_avatar = current_user.profile_image
    db.delete(current_user)
    db.commit()
    remove_avatar_file(old_avatar)
    return {"message": "Your account has been permanently deleted."}
