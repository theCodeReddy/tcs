from datetime import datetime, timezone
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.models import Alert, Machine, User
from app.schemas.alert import AlertCreate, AlertOut, AlertStatusUpdate

router = APIRouter(prefix="/alerts", tags=["Alert System"])


def _serialize_alert(alert: Alert, machine: Machine | None) -> AlertOut:
    return AlertOut(
        id=alert.id,
        alert_code=alert.alert_code,
        machine_id=alert.machine_id,
        machine_code=machine.machine_code if machine else None,
        source=alert.source,  # type: ignore[arg-type]
        severity=alert.severity,  # type: ignore[arg-type]
        title=alert.title,
        message=alert.message,
        status=alert.status,  # type: ignore[arg-type]
        acknowledged_by=alert.acknowledged_by,
        created_at=alert.created_at,
        resolved_at=alert.resolved_at,
    )


@router.get("", response_model=List[AlertOut])
def list_alerts(
    severity: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    source: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> List[AlertOut]:
    """List plant alerts with severity, status, and source filters."""
    query = db.query(Alert)
    if severity and severity != "all":
        query = query.filter(Alert.severity == severity)
    if status_filter and status_filter != "all":
        query = query.filter(Alert.status == status_filter)
    if source and source != "all":
        query = query.filter(Alert.source == source)

    rows = query.order_by(Alert.created_at.desc()).all()
    machine_map = {m.id: m for m in db.query(Machine).all()}
    return [_serialize_alert(a, machine_map.get(a.machine_id) if a.machine_id else None) for a in rows]


@router.post("", response_model=AlertOut, status_code=status.HTTP_201_CREATED)
def create_alert(
    payload: AlertCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager", "Engineer", "Supervisor")),
) -> AlertOut:
    """Create a manual or system alert."""
    machine = None
    if payload.machine_id is not None:
        machine = db.get(Machine, payload.machine_id)
        if not machine:
            raise HTTPException(status_code=404, detail="Machine not found")

    alert = Alert(
        alert_code=f"ALT-{uuid.uuid4().hex[:6].upper()}",
        machine_id=payload.machine_id,
        source=payload.source,
        severity=payload.severity,
        title=payload.title.strip(),
        message=payload.message.strip(),
        status="active",
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return _serialize_alert(alert, machine)


@router.put("/{alert_id}/status", response_model=AlertOut)
def update_alert_status(
    alert_id: int,
    payload: AlertStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AlertOut:
    """Acknowledge or resolve an active alert."""
    alert = db.get(Alert, alert_id)
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    alert.status = payload.status
    if payload.status in ("acknowledged", "resolved"):
        alert.acknowledged_by = current_user.id
    if payload.status == "resolved":
        alert.resolved_at = datetime.now(timezone.utc)
    elif payload.status == "active":
        alert.resolved_at = None

    db.commit()
    db.refresh(alert)
    machine = db.get(Machine, alert.machine_id) if alert.machine_id else None
    return _serialize_alert(alert, machine)


@router.delete("/{alert_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_alert(
    alert_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager")),
) -> None:
    """Delete an alert record (Admin/Manager only)."""
    alert = db.get(Alert, alert_id)
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    db.delete(alert)
    db.commit()

