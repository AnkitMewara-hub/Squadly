"""Authentication, profile dashboard, and password reset routes (/auth)."""

from pathlib import Path
import re
import secrets
from datetime import datetime, timedelta, timezone
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from sqlalchemy import func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import PasswordResetToken, Submission, User
from app.schemas import (
    ForgotPasswordRequest,
    GoogleLoginRequest,
    ProfileUpdate,
    RegisterPendingResponse,
    ResendVerificationRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserLogin,
    UserOut,
    UserRegister,
)
from app.security import create_access_token, get_current_user, hash_password, verify_password
from app.services.email_service import build_verification_url, send_verification_email
from app.services.match_service import ensure_student_profile

router = APIRouter(prefix="/auth", tags=["Authentication"])

AVATAR_DIR = Path(__file__).resolve().parent.parent.parent / "uploads" / "avatars"
AVATAR_DIR.mkdir(parents=True, exist_ok=True)
ALLOWED_AVATAR_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}
MAX_AVATAR_BYTES = 2 * 1024 * 1024  # 2 MB


_PLACEHOLDER_GOOGLE_IDS = {"", "your_google_oauth_client_id.apps.googleusercontent.com"}


def _is_gmail(email: str) -> bool:
    return email.strip().lower().endswith("@gmail.com")


def _unique_username_from_email(db: Session, email: str) -> str:
    local = email.split("@", 1)[0].lower()
    base = re.sub(r"[^a-z0-9_.-]+", "_", local).strip("._-") or "user"
    base = base[:44]
    if len(base) < 3:
        base = f"{base}_qc"
    candidate = base
    suffix = 1
    while db.query(User.id).filter(User.username == candidate).first() is not None:
        suffix += 1
        candidate = f"{base[:44]}_{suffix}"
    return candidate


def _issue_verification_token(user: User) -> str:
    token = secrets.token_urlsafe(32)
    user.verification_token = token
    user.verification_expires_at = datetime.now(timezone.utc) + timedelta(hours=24)
    return token


def _build_user_out(db: Session, user: User) -> UserOut:
    solved_count = (
        db.query(func.count(func.distinct(Submission.problem_id)))
        .filter(Submission.user_id == user.id, Submission.verdict == "Accepted")
        .scalar()
        or 0
    )
    total_submissions = (
        db.query(func.count(Submission.id))
        .filter(Submission.user_id == user.id)
        .scalar()
        or 0
    )
    return UserOut(
        id=user.id,
        name=user.name,
        username=user.username,
        email=user.email,
        preferred_language=user.preferred_language,
        skill_level=user.skill_level,
        avatar_url=user.avatar_url,
        bio=user.bio or "",
        college=user.college or "",
        github_url=user.github_url or "",
        is_verified=bool(user.is_verified),
        streak_count=user.streak_count,
        solved_count=solved_count,
        total_submissions=total_submissions,
        created_at=user.created_at,
    )


@router.post("/register", response_model=RegisterPendingResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    settings = get_settings()
    username = payload.username.strip().lower()
    email = payload.email.strip().lower()

    if not _is_gmail(email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only @gmail.com email addresses are allowed for registration.",
        )

    existing = (
        db.query(User)
        .filter(or_(User.username == username, User.email == email))
        .first()
    )
    if existing:
        field = "Username" if existing.username == username else "Email"
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"{field} is already registered.",
        )

    user = User(
        name=payload.name.strip(),
        username=username,
        email=email,
        password_hash=hash_password(payload.password),
        preferred_language=payload.preferred_language,
        skill_level="Beginner",
        streak_count=0,
        is_online=False,
        is_verified=False,
    )
    token = _issue_verification_token(user)
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username or email is already registered.",
        )
    db.refresh(user)

    ensure_student_profile(db, user)
    email_sent, _mode = send_verification_email(email, user.name, token)
    dev_url = build_verification_url(token) if (not email_sent and settings.environment == "development") else None
    msg = (
        "Verification link sent to your Gmail inbox. Click it to activate your account before signing in."
        if email_sent
        else "Account created! SMTP is not configured locally, so your verification link is logged in the backend console (and shown below for local dev)."
    )
    return RegisterPendingResponse(
        message=msg,
        email=email,
        is_verified=False,
        email_sent=email_sent,
        dev_verification_url=dev_url,
    )


@router.get("/verify-email")
def verify_email(token: str = Query(..., min_length=10), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.verification_token == token).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or already used verification link.",
        )

    expires_at = user.verification_expires_at
    if expires_at is not None:
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Verification link has expired. Please request a new one.",
            )

    user.is_verified = True
    user.verification_token = None
    user.verification_expires_at = None
    db.commit()
    return {
        "message": "Your Gmail address is verified! You can now sign in with your password or Continue with Gmail.",
        "email": user.email,
        "is_verified": True,
    }


@router.post("/resend-verification")
def resend_verification(payload: ResendVerificationRequest, db: Session = Depends(get_db)):
    settings = get_settings()
    email = payload.email.strip().lower()
    if not _is_gmail(email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid @gmail.com address.",
        )

    user = db.query(User).filter(User.email == email).first()
    if not user:
        return {
            "message": "If an unverified account exists for that Gmail address, a verification link has been sent.",
            "email_sent": False,
        }

    if user.is_verified:
        return {
            "message": "This Gmail account is already verified. You can sign in directly.",
            "already_verified": True,
            "email_sent": False,
        }

    token = _issue_verification_token(user)
    db.commit()

    email_sent, _mode = send_verification_email(email, user.name, token)
    dev_url = build_verification_url(token) if (not email_sent and settings.environment == "development") else None
    return {
        "message": (
            "A fresh verification link has been sent to your Gmail inbox."
            if email_sent
            else "Verification link regenerated! SMTP is not configured locally, so check the backend console (or use the dev link below)."
        ),
        "email_sent": email_sent,
        "dev_verification_url": dev_url,
    }


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    identifier = payload.identifier.strip().lower()
    user = (
        db.query(User)
        .filter(or_(User.username == identifier, User.email == identifier))
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username/email or password.",
        )

    if not user.is_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Please click the verification link sent to your Gmail before logging in.",
        )

    user.is_online = True
    db.commit()
    token = create_access_token(user_id=user.id, username=user.username)
    return TokenResponse(access_token=token, user=_build_user_out(db, user))


@router.post("/google-login", response_model=TokenResponse)
def google_login(payload: GoogleLoginRequest, db: Session = Depends(get_db)):
    """Google OAuth sign-in for both new and existing users without duplicates."""
    settings = get_settings()
    client_id = (settings.google_client_id or "").strip()
    if client_id in _PLACEHOLDER_GOOGLE_IDS:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID to backend/.env.",
        )

    try:
        id_info = google_id_token.verify_oauth2_token(
            payload.credential,
            google_requests.Request(),
            client_id,
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Google sign-in token.",
        )

    email = (id_info.get("email") or "").strip().lower()
    email_verified = bool(id_info.get("email_verified"))
    google_sub = str(id_info.get("sub") or "").strip()
    display_name = (id_info.get("name") or "").strip()[:120]

    if not email_verified or not email or not google_sub:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="A verified Google account email is required to sign in.",
        )

    user = (
        db.query(User).filter(User.google_sub == google_sub).first()
        or db.query(User).filter(User.email == email).first()
    )

    if user:
        if user.google_sub and user.google_sub != google_sub:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This email address is linked to a different Google account.",
            )
        if not user.google_sub:
            user.google_sub = google_sub
        if not user.is_verified:
            user.is_verified = True
            user.verification_token = None
            user.verification_expires_at = None
        user.is_online = True
        db.commit()
        db.refresh(user)
    else:
        user = User(
            name=display_name or email.split("@", 1)[0],
            username=_unique_username_from_email(db, email),
            email=email,
            password_hash=hash_password(secrets.token_urlsafe(32)),
            preferred_language="Python",
            skill_level="Beginner",
            streak_count=0,
            is_online=True,
            is_verified=True,
            google_sub=google_sub,
        )
        db.add(user)
        try:
            db.commit()
            db.refresh(user)
        except IntegrityError:
            db.rollback()
            user = (
                db.query(User).filter(User.google_sub == google_sub).first()
                or db.query(User).filter(User.email == email).first()
            )
            if not user:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Account creation conflict. Please try again.",
                )
            user.is_online = True
            db.commit()
            db.refresh(user)

    ensure_student_profile(db, user)
    token = create_access_token(user_id=user.id, username=user.username)
    return TokenResponse(access_token=token, user=_build_user_out(db, user))


@router.post("/logout")
def logout(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    current_user.is_online = False
    db.commit()
    return {"message": "Signed out cleanly."}


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _build_user_out(db, current_user)


@router.patch("/profile", response_model=UserOut)
def update_profile(
    payload: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.preferred_language is not None:
        current_user.preferred_language = payload.preferred_language
    if payload.skill_level is not None:
        current_user.skill_level = payload.skill_level.strip()
    if payload.bio is not None:
        current_user.bio = payload.bio.strip()
    if payload.college is not None:
        current_user.college = payload.college.strip()
    if payload.github_url is not None:
        current_user.github_url = payload.github_url.strip()
    db.commit()
    db.refresh(current_user)
    return _build_user_out(db, current_user)


@router.post("/avatar", response_model=UserOut)
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload or replace the authenticated user's profile photo (max 2 MB)."""
    content_type = (file.content_type or "").lower()
    ext = ALLOWED_AVATAR_TYPES.get(content_type)
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Upload a PNG, JPG, WebP, or GIF image.",
        )

    data = await file.read()
    if len(data) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(data) > MAX_AVATAR_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image must be 2 MB or smaller.",
        )

    # Remove previous uploaded avatar file if stored locally
    if current_user.avatar_url and current_user.avatar_url.startswith("/uploads/avatars/"):
        old_name = Path(current_user.avatar_url).name
        old_path = AVATAR_DIR / old_name
        if old_path.is_file():
            old_path.unlink(missing_ok=True)

    filename = f"u{current_user.id}_{uuid.uuid4().hex[:12]}{ext}"
    target = AVATAR_DIR / filename
    target.write_bytes(data)

    current_user.avatar_url = f"/uploads/avatars/{filename}"
    db.commit()
    db.refresh(current_user)
    return _build_user_out(db, current_user)


@router.delete("/avatar", response_model=UserOut)
def delete_avatar(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete the user's uploaded profile photo and revert to initials."""
    if current_user.avatar_url and current_user.avatar_url.startswith("/uploads/avatars/"):
        old_name = Path(current_user.avatar_url).name
        old_path = AVATAR_DIR / old_name
        if old_path.is_file():
            old_path.unlink(missing_ok=True)
    current_user.avatar_url = None
    db.commit()
    db.refresh(current_user)
    return _build_user_out(db, current_user)


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """Generate a single-use password reset token.

    In production, send `reset_token` via SMTP/SendGrid instead of returning it.
    For local development, we return `dev_reset_token` so the full reset flow
    can be exercised end-to-end.
    """
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user:
        return {"message": "If that email is registered, a password reset link has been generated."}

    raw_token = secrets.token_urlsafe(24)
    reset_entry = PasswordResetToken(
        user_id=user.id,
        token=raw_token,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
        used=False,
    )
    db.add(reset_entry)
    db.commit()
    return {
        "message": "Password reset token generated (expires in 30 minutes).",
        "dev_reset_token": raw_token,
    }


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    entry = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token == payload.token, PasswordResetToken.used.is_(False))
        .first()
    )
    if not entry:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or already used reset token.",
        )

    expires_at = entry.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset token has expired.",
        )

    user = db.query(User).filter(User.id == entry.user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    user.password_hash = hash_password(payload.new_password)
    entry.used = True
    db.commit()
    return {"message": "Password updated successfully. You can now sign in."}
