"""Pydantic schemas for Authentication, Multi-Portal Users, and Profile Management."""

from datetime import date as DateType, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.organization import normalize_organization_type

PortalType = Literal["canteen", "hostel", "restaurant", "retailer"]


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    username: str = Field(..., min_length=3, max_length=60, pattern=r"^[a-zA-Z0-9_.-]+$")
    email: str = Field(..., min_length=5, max_length=180)
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str | None = Field(default=None, min_length=8, max_length=128)
    phone: str = Field(default="", max_length=30)
    organization_name: str = Field(..., min_length=2, max_length=150)
    organization_type: str = Field(default="canteen")
    designation: str = Field(default="", max_length=100)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Please enter a valid email address.")
        return cleaned

    @field_validator("username")
    @classmethod
    def normalize_username(cls, value: str) -> str:
        return value.strip().lower()

    @field_validator("organization_type")
    @classmethod
    def validate_org_type(cls, value: str) -> str:
        return normalize_organization_type(value)

    @field_validator("confirm_password")
    @classmethod
    def check_confirm_password(cls, value: str | None, info):
        if value is not None:
            pw = info.data.get("password")
            if pw is not None and value != pw:
                raise ValueError("Password and confirm password do not match.")
        return value


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=180, description="Registered email address or username")
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def validate_email_or_username(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if not cleaned:
            raise ValueError("Please enter your email or username.")
        return cleaned


class UserProfileOut(BaseModel):
    """Public profile schema — intentionally excludes password_hash."""

    id: int
    organization_id: int
    full_name: str
    username: str
    email: str
    phone: str
    gender: str | None = None
    date_of_birth: DateType | None = None
    address: str
    city: str
    state: str
    country: str
    organization_name: str
    organization_type: str
    designation: str
    department: str | None = None
    employee_id: str | None = None
    profile_image: str | None = None
    role: str
    account_status: str
    created_at: datetime
    updated_at: datetime
    last_login: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    portal: str
    user: UserProfileOut


class ProfileUpdateRequest(BaseModel):
    """Editable profile fields. role, account_status, and organization_type are locked."""

    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    username: str | None = Field(default=None, min_length=3, max_length=60, pattern=r"^[a-zA-Z0-9_.-]+$")
    email: str | None = Field(default=None, min_length=5, max_length=180)
    phone: str | None = Field(default=None, max_length=30)
    gender: str | None = Field(default=None, max_length=30)
    date_of_birth: DateType | None = None
    address: str | None = Field(default=None, max_length=500)
    city: str | None = Field(default=None, max_length=80)
    state: str | None = Field(default=None, max_length=80)
    country: str | None = Field(default=None, max_length=80)
    organization_name: str | None = Field(default=None, min_length=2, max_length=150)
    designation: str | None = Field(default=None, max_length=100)
    department: str | None = Field(default=None, max_length=100)
    employee_id: str | None = Field(default=None, max_length=60)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Please enter a valid email address.")
        return cleaned

    @field_validator("username")
    @classmethod
    def normalize_username(cls, value: str | None) -> str | None:
        return value.strip().lower() if value is not None else None


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("confirm_password")
    @classmethod
    def passwords_match(cls, value: str, info):
        new_pw = info.data.get("new_password")
        if new_pw is not None and value != new_pw:
            raise ValueError("New password and confirm password do not match.")
        return value
