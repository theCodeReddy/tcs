from typing import List

from pydantic import BaseModel

from app.schemas.alert import AlertOut
from app.schemas.machine import MachineOut
from app.schemas.prediction import PredictionOut


class DashboardKPIs(BaseModel):
    total_machines: int
    operational_machines: int
    at_risk_machines: int
    avg_health_score: float
    production_efficiency: float
    total_units_produced: int
    total_target_units: int
    active_alerts: int
    critical_alerts: int
    avg_quality_score: float
    avg_scrap_rate: float
    low_stock_items: int
    upcoming_maintenance: int
    workforce_active: int


class ShiftProductionStat(BaseModel):
    shift: str
    target: int
    actual: int
    efficiency: float


class HealthDistributionStat(BaseModel):
    status: str
    count: int


class RiskBreakdownStat(BaseModel):
    risk_level: str
    count: int


class DashboardSummaryOut(BaseModel):
    kpis: DashboardKPIs
    production_by_shift: List[ShiftProductionStat]
    machine_health_distribution: List[HealthDistributionStat]
    risk_breakdown: List[RiskBreakdownStat]
    recent_alerts: List[AlertOut]
    high_risk_predictions: List[PredictionOut]
    machine_telemetry_snapshot: List[MachineOut]

