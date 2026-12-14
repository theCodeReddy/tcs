from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field

RiskLevel = Literal["Low", "Medium", "High", "Critical"]


class ContributingFactor(BaseModel):
    factor: str
    impact: float
    value: str


class PredictionOut(BaseModel):
    id: int
    machine_id: int
    machine_code: Optional[str] = None
    machine_name: Optional[str] = None
    failure_probability: float
    risk_level: RiskLevel
    predicted_health_score: float
    estimated_rul_hours: float
    root_cause: str
    contributing_factors: List[ContributingFactor]
    recommendation: str
    model_version: str
    confidence_score: float
    created_at: datetime


class CustomPredictionInput(BaseModel):
    machine_id: Optional[int] = None
    temperature: float = Field(..., ge=0, le=200)
    pressure: float = Field(..., ge=0, le=300)
    vibration: float = Field(..., ge=0, le=20)
    runtime_hours: float = Field(..., ge=0)
    downtime_hours: float = Field(default=0.0, ge=0)

