import json
from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import (
    Alert,
    InventoryItem,
    Machine,
    MaintenanceRecord,
    Prediction,
    ProductionOrder,
    QualityInspection,
    User,
)
from app.schemas.alert import AlertOut
from app.schemas.dashboard import (
    DashboardKPIs,
    DashboardSummaryOut,
    HealthDistributionStat,
    RiskBreakdownStat,
    ShiftProductionStat,
)
from app.schemas.machine import MachineOut
from app.schemas.prediction import ContributingFactor, PredictionOut

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


def _serialize_prediction(pred: Prediction, machine: Machine | None) -> PredictionOut:
    factors_raw = []
    try:
        factors_raw = json.loads(pred.contributing_factors or "[]")
    except json.JSONDecodeError:
        factors_raw = []
    return PredictionOut(
        id=pred.id,
        machine_id=pred.machine_id,
        machine_code=machine.machine_code if machine else None,
        machine_name=machine.name if machine else None,
        failure_probability=pred.failure_probability,
        risk_level=pred.risk_level,  # type: ignore[arg-type]
        predicted_health_score=pred.predicted_health_score,
        estimated_rul_hours=pred.estimated_rul_hours,
        root_cause=pred.root_cause,
        contributing_factors=[ContributingFactor(**f) for f in factors_raw],
        recommendation=pred.recommendation,
        model_version=pred.model_version,
        confidence_score=pred.confidence_score,
        created_at=pred.created_at,
    )


@router.get("/summary", response_model=DashboardSummaryOut)
def get_dashboard_summary(
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> DashboardSummaryOut:
    """Aggregate real-time plant KPIs, shift production, machine health, alerts, and AI risk."""
    machines: List[Machine] = db.query(Machine).order_by(Machine.id.asc()).all()
    orders: List[ProductionOrder] = db.query(ProductionOrder).all()
    alerts: List[Alert] = db.query(Alert).order_by(Alert.created_at.desc()).all()
    inspections: List[QualityInspection] = db.query(QualityInspection).all()
    inventory: List[InventoryItem] = db.query(InventoryItem).all()
    maintenance: List[MaintenanceRecord] = db.query(MaintenanceRecord).all()
    workforce_active = db.query(User).filter(User.is_active.is_(True)).count()

    machine_map = {m.id: m for m in machines}

    total_machines = len(machines)
    operational_machines = sum(1 for m in machines if m.status == "operational")
    at_risk_machines = sum(1 for m in machines if m.status in ("warning", "critical"))
    avg_health = (
        round(sum(m.health_score for m in machines) / total_machines, 1)
        if total_machines
        else 0.0
    )

    total_target = sum(o.target_quantity for o in orders)
    total_actual = sum(o.actual_output for o in orders)
    prod_efficiency = round((total_actual / total_target) * 100, 1) if total_target else 0.0

    active_alerts = sum(1 for a in alerts if a.status == "active")
    critical_alerts = sum(
        1 for a in alerts if a.status == "active" and a.severity == "critical"
    )

    avg_quality = (
        round(sum(q.quality_score for q in inspections) / len(inspections), 1)
        if inspections
        else 100.0
    )
    avg_scrap = (
        round(sum(q.scrap_rate for q in inspections) / len(inspections), 2)
        if inspections
        else 0.0
    )

    low_stock_items = sum(
        1 for i in inventory if i.status in ("low_stock", "critical", "out_of_stock")
    )
    upcoming_maintenance = sum(
        1 for m in maintenance if m.status in ("scheduled", "in_progress", "overdue")
    )

    # Shift breakdown
    shifts = ["Morning", "Afternoon", "Night"]
    production_by_shift: List[ShiftProductionStat] = []
    for sh in shifts:
        sh_orders = [o for o in orders if o.shift == sh]
        t_qty = sum(o.target_quantity for o in sh_orders)
        a_qty = sum(o.actual_output for o in sh_orders)
        eff = round((a_qty / t_qty) * 100, 1) if t_qty else 0.0
        production_by_shift.append(
            ShiftProductionStat(shift=sh, target=t_qty, actual=a_qty, efficiency=eff)
        )

    # Machine health distribution
    status_order = ["operational", "warning", "critical", "maintenance", "offline"]
    machine_health_distribution = [
        HealthDistributionStat(
            status=st, count=sum(1 for m in machines if m.status == st)
        )
        for st in status_order
        if any(m.status == st for m in machines)
    ]

    # Latest prediction per machine
    all_preds = (
        db.query(Prediction).order_by(Prediction.created_at.desc(), Prediction.id.desc()).all()
    )
    latest_by_machine: dict[int, Prediction] = {}
    for p in all_preds:
        if p.machine_id not in latest_by_machine:
            latest_by_machine[p.machine_id] = p

    risk_levels = ["Low", "Medium", "High", "Critical"]
    risk_breakdown = [
        RiskBreakdownStat(
            risk_level=rl,
            count=sum(1 for p in latest_by_machine.values() if p.risk_level == rl),
        )
        for rl in risk_levels
    ]

    high_risk_preds = sorted(
        latest_by_machine.values(),
        key=lambda p: p.failure_probability,
        reverse=True,
    )[:5]

    recent_alerts_out = [
        AlertOut(
            id=a.id,
            alert_code=a.alert_code,
            machine_id=a.machine_id,
            machine_code=machine_map[a.machine_id].machine_code
            if a.machine_id and a.machine_id in machine_map
            else None,
            source=a.source,  # type: ignore[arg-type]
            severity=a.severity,  # type: ignore[arg-type]
            title=a.title,
            message=a.message,
            status=a.status,  # type: ignore[arg-type]
            acknowledged_by=a.acknowledged_by,
            created_at=a.created_at,
            resolved_at=a.resolved_at,
        )
        for a in alerts[:6]
    ]

    return DashboardSummaryOut(
        kpis=DashboardKPIs(
            total_machines=total_machines,
            operational_machines=operational_machines,
            at_risk_machines=at_risk_machines,
            avg_health_score=avg_health,
            production_efficiency=prod_efficiency,
            total_units_produced=total_actual,
            total_target_units=total_target,
            active_alerts=active_alerts,
            critical_alerts=critical_alerts,
            avg_quality_score=avg_quality,
            avg_scrap_rate=avg_scrap,
            low_stock_items=low_stock_items,
            upcoming_maintenance=upcoming_maintenance,
            workforce_active=workforce_active,
        ),
        production_by_shift=production_by_shift,
        machine_health_distribution=machine_health_distribution,
        risk_breakdown=risk_breakdown,
        recent_alerts=recent_alerts_out,
        high_risk_predictions=[
            _serialize_prediction(p, machine_map.get(p.machine_id))
            for p in high_risk_preds
        ],
        machine_telemetry_snapshot=[
            MachineOut.model_validate(m) for m in machines[:6]
        ],
    )

