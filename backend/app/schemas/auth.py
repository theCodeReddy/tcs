from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field

RoleType = Literal["Admin", "Manager", "Engineer", "Supervisor"]
ShiftType = Literal["Morning", "Afternoon", "Night"]
ThemeType = Literal["light", "dark"]


class LoginRequest(BaseModel):
    identifier: str = Field(..., min_length=2, description="Username or email address")
    password: str = Field(..., min_length=4)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: EmailStr
    full_name: str
    role: RoleType
    department: str
    shift: ShiftType
    is_active: bool
    notification_email: bool
    notification_critical_only: bool
    theme_preference: ThemeType
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: UserOut


class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=120)
    department: Optional[str] = Field(None, min_length=2, max_length=64)
    shift: Optional[ShiftType] = None
    notification_email: Optional[bool] = None
    notification_critical_only: Optional[bool] = None
    theme_preference: Optional[ThemeType] = None


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=4)
    new_password: str = Field(..., min_length=6, max_length=128)


class UserAdminCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)
    role: RoleType = "Engineer"
    department: str = Field(default="Operations", max_length=64)
    shift: ShiftType = "Morning"


class UserAdminUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=120)
    role: Optional[RoleType] = None
    department: Optional[str] = Field(None, max_length=64)
    shift: Optional[ShiftType] = None
    is_active: Optional[bool] = None

