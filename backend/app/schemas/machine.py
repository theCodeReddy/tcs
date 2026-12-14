from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

MachineStatus = Literal["operational", "warning", "critical", "maintenance", "offline"]


class MachineOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    machine_code: str
    name: str
    line: str
    machine_type: str
    location: str
    temperature: float
    pressure: float
    vibration: float
    runtime_hours: float
    downtime_hours: float
    status: MachineStatus
    health_score: float
    rated_temp_max: float
    rated_pressure_max: float
    rated_vibration_max: float
    last_telemetry_at: datetime
    created_at: datetime


class MachineCreate(BaseModel):
    machine_code: str = Field(..., min_length=2, max_length=32)
    name: str = Field(..., min_length=2, max_length=120)
    line: str = Field(..., min_length=2, max_length=64)
    machine_type: str = Field(..., min_length=2, max_length=64)
    location: str = Field(default="Plant Floor A", max_length=64)
    temperature: float = Field(default=62.0, ge=0)
    pressure: float = Field(default=110.0, ge=0)
    vibration: float = Field(default=1.5, ge=0)
    runtime_hours: float = Field(default=0.0, ge=0)
    downtime_hours: float = Field(default=0.0, ge=0)
    rated_temp_max: float = Field(default=85.0, gt=0)
    rated_pressure_max: float = Field(default=145.0, gt=0)
    rated_vibration_max: float = Field(default=4.5, gt=0)


class MachineUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    line: Optional[str] = Field(None, max_length=64)
    location: Optional[str] = Field(None, max_length=64)
    temperature: Optional[float] = Field(None, ge=0)
    pressure: Optional[float] = Field(None, ge=0)
    vibration: Optional[float] = Field(None, ge=0)
    runtime_hours: Optional[float] = Field(None, ge=0)
    downtime_hours: Optional[float] = Field(None, ge=0)
    status: Optional[MachineStatus] = None
    health_score: Optional[float] = Field(None, ge=0, le=100)

