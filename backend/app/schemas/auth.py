from typing import Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from app.schemas.user import UserResponse


def _validate_password_strength(v: str) -> str:
    if len(v) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    if len(v.encode("utf-8")) > 72:
        raise ValueError("Password cannot exceed 72 bytes.")
    return v


def _validate_recovery_pin_rules(v: Optional[str]) -> Optional[str]:
    if v is None:
        return None
    cleaned = v.strip()
    if not cleaned:
        return None
    if len(cleaned) < 4 or len(cleaned) > 20:
        raise ValueError("Recovery PIN must be between 4 and 20 characters.")
    return cleaned


class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(...)
    daily_study_minutes: int = Field(default=120, ge=30, le=720)
    recovery_pin: Optional[str] = Field(default=None)

    @field_validator("password")
    @classmethod
    def validate_password_rules(cls, v: str) -> str:
        return _validate_password_strength(v)

    @field_validator("recovery_pin")
    @classmethod
    def validate_optional_pin(cls, v: Optional[str]) -> Optional[str]:
        return _validate_recovery_pin_rules(v)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class AuthResponse(BaseModel):
    message: str
    user: UserResponse
    token: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ForgotPasswordResponse(BaseModel):
    message: str
    email_configured: bool


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp_code: Optional[str] = None
    recovery_pin: Optional[str] = None
    new_password: str = Field(...)

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, v: str) -> str:
        return _validate_password_strength(v)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(...)

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, v: str) -> str:
        return _validate_password_strength(v)


class SetRecoveryPinRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    recovery_pin: str = Field(...)

    @field_validator("recovery_pin")
    @classmethod
    def validate_pin(cls, v: str) -> str:
        cleaned = _validate_recovery_pin_rules(v)
        if not cleaned:
            raise ValueError("Recovery PIN must be between 4 and 20 characters.")
        return cleaned
