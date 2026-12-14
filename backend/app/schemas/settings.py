from datetime import datetime
from typing import Dict, Optional

from pydantic import BaseModel, ConfigDict


class SystemSettingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    key: str
    value: str
    category: str
    description: Optional[str] = None
    updated_at: datetime


class SystemSettingsUpdate(BaseModel):
    settings: Dict[str, str]

