import secrets
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User
from app.schemas.auth import (
    UserRegister,
    UserLogin,
    AuthResponse,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    ResetPasswordRequest,
    ChangePasswordRequest,
    SetRecoveryPinRequest,
)
from app.schemas.user import UserResponse, UserUpdate
from app.security.auth import hash_password, verify_password, create_access_token, DUMMY_PASSWORD_HASH
from app.security.deps import get_current_user
from app.security.rate_limiter import auth_rate_limiter
from app.services.email_service import send_password_reset_email
from app.config import settings
from app.analytics import log_event

router = APIRouter(prefix="/api", tags=["Authentication"])


@router.post("/auth/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register_user(
    payload: UserRegister,
    request: Request,
    response: Response,
    db: Session = Depends(get_db)
):
    """
    Register a new student account.
    Checks rate limits, email uniqueness, password rules, hashes password with bcrypt, sets httpOnly cookie.
    """
    auth_rate_limiter.check_register(request)

    normalized_email = payload.email.lower().strip()
    existing_user = db.query(User).filter(User.email == normalized_email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email address already exists."
        )

    hashed_pw = hash_password(payload.password)
    hashed_pin = hash_password(payload.recovery_pin) if payload.recovery_pin else None
    user = User(
        name=payload.name.strip(),
        email=normalized_email,
        password_hash=hashed_pw,
        auth_provider="local",
        daily_study_minutes=payload.daily_study_minutes,
        recovery_pin_hash=hashed_pin,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    log_event(db, "signup", user_id=user.id, properties={"daily_study_minutes": user.daily_study_minutes})

    # Issue JWT and set httpOnly cookie
    token = create_access_token(data={"sub": user.id, "email": user.email})
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        max_age=settings.ACCESS_TOKEN_MINUTES * 60,
        path="/"
    )

    return AuthResponse(
        message="Registration successful.",
        user=UserResponse.model_validate(user),
        token=token
    )


@router.post("/auth/login", response_model=AuthResponse, status_code=status.HTTP_200_OK)
def login_user(
    payload: UserLogin,
    request: Request,
    response: Response,
    db: Session = Depends(get_db)
):
    """
    Authenticate user via email and password.
    Checks rate limits, prevents timing enumeration with dummy verification, sets httpOnly JWT cookie.
    """
    auth_rate_limiter.check_login(request, email=payload.email)

    normalized_email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == normalized_email).first()

    # Constant-time mitigation: if user does not exist, run dummy hash verification
    if not user or not user.password_hash:
        verify_password(payload.password, DUMMY_PASSWORD_HASH)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password."
        )

    # Verify actual password hash
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password."
        )

    token = create_access_token(data={"sub": user.id, "email": user.email})
    log_event(db, "session_logged", user_id=user.id)
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        max_age=settings.ACCESS_TOKEN_MINUTES * 60,
        path="/"
    )

    return AuthResponse(
        message="Login successful.",
        user=UserResponse.model_validate(user),
        token=token
    )


@router.post("/auth/logout", status_code=status.HTTP_200_OK)
def logout_user(response: Response):
    """
    Clears the httpOnly access_token cookie.
    """
    response.delete_cookie(
        key="access_token",
        path="/",
        httponly=True,
        samesite="lax"
    )
    return {"message": "Logged out successfully."}


@router.get("/me", response_model=UserResponse, status_code=status.HTTP_200_OK)
@router.get("/auth/me", response_model=UserResponse, status_code=status.HTTP_200_OK)
def get_authenticated_user(current_user: User = Depends(get_current_user)):
    """
    Returns the currently authenticated user based on httpOnly cookie.
    Protected endpoint.
    """
    return UserResponse.model_validate(current_user)


@router.patch("/me", response_model=UserResponse, status_code=status.HTTP_200_OK)
@router.patch("/auth/me", response_model=UserResponse, status_code=status.HTTP_200_OK)
def update_authenticated_user(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Update profile fields (name, daily_study_minutes, college, semester) for the authenticated student.
    """
    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.daily_study_minutes is not None:
        current_user.daily_study_minutes = payload.daily_study_minutes
    if payload.college is not None:
        current_user.college = payload.college.strip()
    if payload.semester is not None:
        current_user.semester = payload.semester.strip()

    db.commit()
    db.refresh(current_user)
    return UserResponse.model_validate(current_user)


@router.post("/auth/forgot-password", response_model=ForgotPasswordResponse, status_code=status.HTTP_200_OK)
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Initiates password reset via email OTP when an email provider is configured.
    Returns email_configured status without leaking whether an account exists.
    """
    auth_rate_limiter.check_password_reset(request, email=payload.email)

    if not settings.email_reset_configured:
        return ForgotPasswordResponse(
            message="Email reset is not configured on this server yet. Please use your Recovery PIN instead.",
            email_configured=False,
        )

    normalized_email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == normalized_email).first()

    if user:
        otp_code = f"{secrets.randbelow(900000) + 100000}"
        user.reset_otp_hash = hash_password(otp_code)
        user.reset_otp_expires_at = datetime.now(timezone.utc) + timedelta(minutes=15)
        db.commit()
        send_password_reset_email(user.email, user.name, otp_code)

    return ForgotPasswordResponse(
        message="If an account exists for that email, a 6-digit reset code has been sent.",
        email_configured=True,
    )


@router.post("/auth/reset-password", status_code=status.HTTP_200_OK)
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Resets a forgotten password after verifying either a valid 6-digit email OTP
    or the user's pre-configured secret Recovery PIN.
    """
    auth_rate_limiter.check_password_reset(request, email=payload.email)

    otp_val = payload.otp_code.strip() if payload.otp_code else ""
    pin_val = payload.recovery_pin.strip() if payload.recovery_pin else ""
    if not otp_val and not pin_val:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide either an email reset code or your recovery PIN.",
        )

    normalized_email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == normalized_email).first()

    if not user:
        verify_password(otp_val or pin_val, DUMMY_PASSWORD_HASH)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid email, reset code, or recovery PIN.",
        )

    verified = False
    now = datetime.now(timezone.utc)

    if otp_val and user.reset_otp_hash and user.reset_otp_expires_at:
        exp = user.reset_otp_expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp >= now and verify_password(otp_val, user.reset_otp_hash):
            verified = True

    if not verified and pin_val and user.recovery_pin_hash:
        if verify_password(pin_val, user.recovery_pin_hash):
            verified = True

    if not verified:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid email, reset code, or recovery PIN.",
        )

    user.password_hash = hash_password(payload.new_password)
    user.reset_otp_hash = None
    user.reset_otp_expires_at = None
    db.commit()

    return {"message": "Password reset successful. You can now log in with your new password."}


@router.post("/auth/change-password", status_code=status.HTTP_200_OK)
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Changes password for the currently authenticated student after verifying current password."""
    if not current_user.password_hash or not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Current password is incorrect.",
        )

    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully."}


@router.post("/auth/recovery-pin", response_model=UserResponse, status_code=status.HTTP_200_OK)
def set_recovery_pin(
    payload: SetRecoveryPinRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Sets or updates the secret Recovery PIN for the authenticated student."""
    if not current_user.password_hash or not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Current password is incorrect.",
        )

    current_user.recovery_pin_hash = hash_password(payload.recovery_pin)
    db.commit()
    db.refresh(current_user)
    return UserResponse.model_validate(current_user)



@router.delete("/me", status_code=status.HTTP_200_OK)
@router.delete("/auth/me", status_code=status.HTTP_200_OK)
def delete_authenticated_user(
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Permanently deletes current user account and all associated academic data (Right to be Forgotten / DPDP Act 2023).
    Cascades to:
    - subjects, units, topics, exams
    - tasks
    - topic_reviews and study_sessions
    - daily_plans and recommendations
    - push_subscriptions and notification_preferences
    Clears httpOnly access_token cookie.
    """
    user_id = current_user.id

    from app.models.academic import Subject, Task
    from app.models.learning import TopicReview, StudySession
    from app.models.planner import DailyPlan, Recommendation
    from app.models.notifications import PushSubscription, NotificationPreference
    from app.models.payment import Payment

    # 1. Update payments: keep amount/UTR/date, set user_id to None
    db.query(Payment).filter(Payment.user_id == user_id).update({Payment.user_id: None}, synchronize_session=False)

    # 2. Explicitly wipe user records across all tables
    db.query(TopicReview).filter(TopicReview.user_id == user_id).delete(synchronize_session=False)
    db.query(StudySession).filter(StudySession.user_id == user_id).delete(synchronize_session=False)
    db.query(Recommendation).filter(Recommendation.user_id == user_id).delete(synchronize_session=False)
    db.query(DailyPlan).filter(DailyPlan.user_id == user_id).delete(synchronize_session=False)
    db.query(PushSubscription).filter(PushSubscription.user_id == user_id).delete(synchronize_session=False)
    db.query(NotificationPreference).filter(NotificationPreference.user_id == user_id).delete(synchronize_session=False)
    db.query(Task).filter(Task.user_id == user_id).delete(synchronize_session=False)

    # 3. Delete subjects (cascades to units, topics, and exams)
    subjects = db.query(Subject).filter(Subject.user_id == user_id).all()
    for s in subjects:
        db.delete(s)

    # 4. Delete user row
    db.delete(current_user)
    db.commit()

    # 4. Clear httpOnly auth cookie
    response.delete_cookie(
        key="access_token",
        path="/",
        httponly=True,
        samesite="lax"
    )

    return {
        "message": "Account and all associated academic data have been permanently wiped.",
        "deleted_user_id": user_id
    }

