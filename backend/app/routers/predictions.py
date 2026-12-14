import json
from typing import Any, Dict, List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.models import Alert, Machine, Prediction, SystemSetting, User
from app.schemas.prediction import (
    ContributingFactor,
    CustomPredictionInput,
    PredictionOut,
)
from app.services.ai_engine import ai_engine

router = APIRouter(prefix="/predictions", tags=["AI Prediction Engine"])


def _get_thresholds(db: Session) -> tuple[float, float, bool]:
    settings_map = {s.key: s.value for s in db.query(SystemSetting).all()}
    high_t = float(settings_map.get("ai_high_risk_threshold", "0.55"))
    crit_t = float(settings_map.get("ai_critical_risk_threshold", "0.78"))
    auto_alert = settings_map.get("auto_alert_on_critical", "true").lower() == "true"
    return high_t, crit_t, auto_alert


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


@router.get("", response_model=List[PredictionOut])
def list_predictions(
    risk_level: Optional[str] = Query(None),
    latest_only: bool = Query(True),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> List[PredictionOut]:
    """List AI failure predictions across machines."""
    preds = (
        db.query(Prediction)
        .order_by(Prediction.created_at.desc(), Prediction.id.desc())
        .all()
    )
    machine_map = {m.id: m for m in db.query(Machine).all()}

    if latest_only:
        seen = set()
        filtered = []
        for p in preds:
            if p.machine_id not in seen:
                seen.add(p.machine_id)
                filtered.append(p)
        preds = filtered

    if risk_level and risk_level != "all":
        preds = [p for p in preds if p.risk_level == risk_level]

    preds.sort(key=lambda p: p.failure_probability, reverse=True)
    return [_serialize_prediction(p, machine_map.get(p.machine_id)) for p in preds]


@router.get("/model-metrics")
def get_model_metrics(
    _current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """Return Scikit-Learn RandomForest validation metrics and feature importances."""
    return ai_engine.metrics


@router.post("/run-fleet", response_model=List[PredictionOut])
def run_fleet_predictions(
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager", "Engineer", "Supervisor")),
) -> List[PredictionOut]:
    """Run Scikit-Learn predictive risk classification on every active machine."""
    machines = db.query(Machine).order_by(Machine.id.asc()).all()
    high_t, crit_t, auto_alert = _get_thresholds(db)
    results: List[PredictionOut] = []

    for m in machines:
        res = ai_engine.predict(
            machine_code=m.machine_code,
            temperature=m.temperature,
            pressure=m.pressure,
            vibration=m.vibration,
            runtime_hours=m.runtime_hours,
            downtime_hours=m.downtime_hours,
            rated_temp_max=m.rated_temp_max,
            rated_pressure_max=m.rated_pressure_max,
            rated_vibration_max=m.rated_vibration_max,
            high_threshold=high_t,
            critical_threshold=crit_t,
        )
        pred = Prediction(
            machine_id=m.id,
            failure_probability=res.failure_probability,
            risk_level=res.risk_level,
            predicted_health_score=res.predicted_health_score,
            estimated_rul_hours=res.estimated_rul_hours,
            root_cause=res.root_cause,
            contributing_factors=json.dumps(res.contributing_factors),
            recommendation=res.recommendation,
            model_version=res.model_version,
            confidence_score=res.confidence_score,
        )
        db.add(pred)
        db.flush()

        if auto_alert and res.risk_level == "Critical":
            existing_alert = (
                db.query(Alert)
                .filter(
                    Alert.machine_id == m.id,
                    Alert.source == "ai_engine",
                    Alert.status == "active",
                )
                .first()
            )
            if not existing_alert:
                db.add(
                    Alert(
                        alert_code=f"ALT-{uuid.uuid4().hex[:6].upper()}",
                        machine_id=m.id,
                        source="ai_engine",
                        severity="critical",
                        title=f"AI Critical Failure Risk on {m.machine_code} ({int(res.failure_probability * 100)}%)",
                        message=f"{res.root_cause}. Action: {res.recommendation}",
                        status="active",
                    )
                )

        results.append(_serialize_prediction(pred, m))

    db.commit()
    results.sort(key=lambda r: r.failure_probability, reverse=True)
    return results


@router.post("/simulate", response_model=PredictionOut)
def simulate_prediction(
    payload: CustomPredictionInput,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> PredictionOut:
    """Run a non-persisted 'what-if' prediction for custom telemetry inputs."""
    machine: Machine | None = None
    if payload.machine_id is not None:
        machine = db.get(Machine, payload.machine_id)
        if not machine:
            raise HTTPException(status_code=404, detail="Machine not found")

    high_t, crit_t, _ = _get_thresholds(db)
    code = machine.machine_code if machine else "SIM-UNIT"
    res = ai_engine.predict(
        machine_code=code,
        temperature=payload.temperature,
        pressure=payload.pressure,
        vibration=payload.vibration,
        runtime_hours=payload.runtime_hours,
        downtime_hours=payload.downtime_hours,
        rated_temp_max=machine.rated_temp_max if machine else 85.0,
        rated_pressure_max=machine.rated_pressure_max if machine else 145.0,
        rated_vibration_max=machine.rated_vibration_max if machine else 4.5,
        high_threshold=high_t,
        critical_threshold=crit_t,
    )

    from datetime import datetime, timezone

    return PredictionOut(
        id=0,
        machine_id=machine.id if machine else 0,
        machine_code=code,
        machine_name=machine.name if machine else "Simulated Asset",
        failure_probability=res.failure_probability,
        risk_level=res.risk_level,  # type: ignore[arg-type]
        predicted_health_score=res.predicted_health_score,
        estimated_rul_hours=res.estimated_rul_hours,
        root_cause=res.root_cause,
        contributing_factors=[ContributingFactor(**f) for f in res.contributing_factors],
        recommendation=res.recommendation,
        model_version=res.model_version,
        confidence_score=res.confidence_score,
        created_at=datetime.now(timezone.utc),
    )

