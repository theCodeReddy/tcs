from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

AlertSeverity = Literal["critical", "warning", "success", "info"]
AlertStatus = Literal["active", "acknowledged", "resolved"]
AlertSource = Literal["machine", "inventory", "quality", "ai_engine", "maintenance", "system"]


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    alert_code: str
    machine_id: Optional[int] = None
    machine_code: Optional[str] = None
    source: AlertSource
    severity: AlertSeverity
    title: str
    message: str
    status: AlertStatus
    acknowledged_by: Optional[int] = None
    created_at: datetime
    resolved_at: Optional[datetime] = None


class AlertCreate(BaseModel):
    machine_id: Optional[int] = None
    source: AlertSource = "system"
    severity: AlertSeverity = "warning"
    title: str = Field(..., min_length=3, max_length=160)
    message: str = Field(..., min_length=3)


class AlertStatusUpdate(BaseModel):
    status: AlertStatus

