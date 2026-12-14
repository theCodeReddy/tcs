from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.models import SystemSetting, User
from app.schemas.settings import SystemSettingOut, SystemSettingsUpdate

router = APIRouter(prefix="/settings", tags=["Settings"])


@router.get("", response_model=List[SystemSettingOut])
def get_system_settings(
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> List[SystemSettingOut]:
    """Retrieve global plant and AI engine configuration settings."""
    rows = db.query(SystemSetting).order_by(SystemSetting.id.asc()).all()
    return [SystemSettingOut.model_validate(r) for r in rows]


@router.put("", response_model=List[SystemSettingOut])
def update_system_settings(
    payload: SystemSettingsUpdate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager")),
) -> List[SystemSettingOut]:
    """Update global system configuration settings (Admin & Manager only)."""
    for key, value in payload.settings.items():
        setting = db.query(SystemSetting).filter(SystemSetting.key == key).first()
        if setting:
            setting.value = str(value)
        else:
            db.add(
                SystemSetting(
                    key=key,
                    value=str(value),
                    category="custom",
                    description="Custom platform configuration",
                )
            )
    db.commit()
    rows = db.query(SystemSetting).order_by(SystemSetting.id.asc()).all()
    return [SystemSettingOut.model_validate(r) for r in rows]

