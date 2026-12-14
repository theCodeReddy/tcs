from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

MaintenanceType = Literal["preventive", "corrective", "predictive"]
MaintenanceStatus = Literal["scheduled", "in_progress", "completed", "overdue"]
PriorityLevel = Literal["low", "medium", "high", "critical"]


class MaintenanceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    ticket_code: str
    machine_id: int
    machine_code: Optional[str] = None
    machine_name: Optional[str] = None
    maintenance_type: MaintenanceType
    title: str
    description: str
    technician_name: str
    assigned_to_id: Optional[int] = None
    scheduled_date: datetime
    completed_date: Optional[datetime] = None
    cost: float
    status: MaintenanceStatus
    priority: PriorityLevel
    created_at: datetime


class MaintenanceCreate(BaseModel):
    ticket_code: str = Field(..., min_length=3, max_length=32)
    machine_id: int
    maintenance_type: MaintenanceType = "preventive"
    title: str = Field(..., min_length=3, max_length=160)
    description: str = ""
    technician_name: str = Field(..., min_length=2, max_length=120)
    scheduled_date: datetime
    cost: float = Field(default=0.0, ge=0)
    priority: PriorityLevel = "medium"


class MaintenanceUpdate(BaseModel):
    maintenance_type: Optional[MaintenanceType] = None
    title: Optional[str] = Field(None, min_length=3, max_length=160)
    description: Optional[str] = None
    technician_name: Optional[str] = Field(None, min_length=2, max_length=120)
    scheduled_date: Optional[datetime] = None
    cost: Optional[float] = Field(None, ge=0)
    status: Optional[MaintenanceStatus] = None
    priority: Optional[PriorityLevel] = None

