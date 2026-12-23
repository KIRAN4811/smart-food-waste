"""Authentication, password hashing (bcrypt), JWT handling, and safe avatar uploads."""

import os
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import bcrypt
import jwt
from fastapi import Depends, HTTPException, UploadFile, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import BASE_DIR, DATABASE_DIR, get_db
from app.models import User

# Avatar storage directory (inside backend/uploads/avatars/)
UPLOAD_ROOT = BASE_DIR / "uploads"
AVATAR_DIR = UPLOAD_ROOT / "avatars"
AVATAR_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png"}
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png"}
MAX_AVATAR_BYTES = 2 * 1024 * 1024  # 2 MB

JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = 24
bearer_scheme = HTTPBearer(auto_error=False)


def _load_secret_key() -> str:
    """Read JWT secret from SECRET_KEY / JWT_SECRET_KEY env var, or persist a random local secret key."""
    env_secret = (os.getenv("SECRET_KEY") or os.getenv("JWT_SECRET_KEY") or "").strip()
    if env_secret:
        return env_secret
    secret_file = DATABASE_DIR / ".jwt_secret"
    if secret_file.exists():
        stored = secret_file.read_text(encoding="utf-8").strip()
        if stored:
            return stored
    generated = secrets.token_hex(32)
    secret_file.write_text(generated, encoding="utf-8")
    return generated


JWT_SECRET_KEY = _load_secret_key()


def hash_password(plain_password: str) -> str:
    """Hash a plain-text password securely with bcrypt."""
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(plain_password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plain-text password against a stored bcrypt hash."""
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def create_access_token(user_id: int, username: str) -> str:
    """Create a signed JWT token for an authenticated user."""
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "username": username,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=JWT_EXPIRE_HOURS)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """FastAPI dependency returning the authenticated User or raising HTTP 401."""
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = credentials.credentials
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        user_id = int(payload.get("sub", ""))
    except (jwt.PyJWTError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    user = db.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account not found or has been deleted.",
        )
    if user.account_status.lower() != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is inactive. Please contact an administrator.",
        )
    return user


def require_portal(expected_portal: str):
    """Dependency enforcing that the signed-in user belongs to the requested portal type."""

    def _checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.organization_type != expected_portal:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"Access denied. This portal is for '{expected_portal}' accounts, "
                    f"but your account belongs to '{current_user.organization_type}'."
                ),
            )
        return current_user

    return _checker


def _has_valid_image_signature(contents: bytes, ext: str) -> bool:
    """Inspect magic bytes to confirm the file really is a JPEG or PNG image."""
    if ext in {".jpg", ".jpeg"}:
        return contents.startswith(b"\xff\xd8\xff")
    if ext == ".png":
        return contents.startswith(b"\x89PNG\r\n\x1a\n")
    return False


async def save_avatar_file(upload: UploadFile) -> str:
    """Validate and save a profile image safely, returning its public URL path."""
    filename = upload.filename or ""
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only JPG, JPEG, and PNG images are allowed.",
        )
    if upload.content_type and upload.content_type.lower() not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image MIME type. Upload a JPG, JPEG, or PNG image.",
        )

    contents = await upload.read()
    if not contents:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded image is empty.")
    if len(contents) > MAX_AVATAR_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image size exceeds the 2 MB limit.",
        )
    if not _has_valid_image_signature(contents, ext):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content does not match a valid JPG or PNG image.",
        )

    safe_name = f"{uuid.uuid4().hex}{ext}"
    dest = AVATAR_DIR / safe_name
    dest.write_bytes(contents)
    return f"/uploads/avatars/{safe_name}"


def remove_avatar_file(profile_image_path: str | None) -> None:
    """Safely delete an old avatar file inside AVATAR_DIR if it exists."""
    if not profile_image_path:
        return
    if not profile_image_path.startswith("/uploads/avatars/"):
        return
    filename = Path(profile_image_path).name
    target = (AVATAR_DIR / filename).resolve()
    try:
        target.relative_to(AVATAR_DIR.resolve())
    except ValueError:
        return
    if target.exists() and target.is_file():
        target.unlink()
