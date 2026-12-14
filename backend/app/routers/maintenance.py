from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.models import Machine, MaintenanceRecord, User
from app.schemas.maintenance import (
    MaintenanceCreate,
    MaintenanceOut,
    MaintenanceUpdate,
)

router = APIRouter(prefix="/maintenance", tags=["Maintenance"])


def _serialize_maintenance(
    rec: MaintenanceRecord, machine: Machine | None
) -> MaintenanceOut:
    return MaintenanceOut(
        id=rec.id,
        ticket_code=rec.ticket_code,
        machine_id=rec.machine_id,
        machine_code=machine.machine_code if machine else None,
        machine_name=machine.name if machine else None,
        maintenance_type=rec.maintenance_type,  # type: ignore[arg-type]
        title=rec.title,
        description=rec.description,
        technician_name=rec.technician_name,
        assigned_to_id=rec.assigned_to_id,
        scheduled_date=rec.scheduled_date,
        completed_date=rec.completed_date,
        cost=rec.cost,
        status=rec.status,  # type: ignore[arg-type]
        priority=rec.priority,  # type: ignore[arg-type]
        created_at=rec.created_at,
    )


@router.get("", response_model=List[MaintenanceOut])
def list_maintenance(
    status_filter: Optional[str] = Query(None, alias="status"),
    maintenance_type: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> List[MaintenanceOut]:
    """List maintenance schedules and service history."""
    query = db.query(MaintenanceRecord)
    if status_filter and status_filter != "all":
        query = query.filter(MaintenanceRecord.status == status_filter)
    if maintenance_type and maintenance_type != "all":
        query = query.filter(MaintenanceRecord.maintenance_type == maintenance_type)

    records = query.order_by(MaintenanceRecord.scheduled_date.asc()).all()
    machine_map = {m.id: m for m in db.query(Machine).all()}
    return [_serialize_maintenance(r, machine_map.get(r.machine_id)) for r in records]


@router.post("", response_model=MaintenanceOut, status_code=status.HTTP_201_CREATED)
def create_maintenance(
    payload: MaintenanceCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager", "Engineer", "Supervisor")),
) -> MaintenanceOut:
    """Schedule a new maintenance work order."""
    machine = db.get(Machine, payload.machine_id)
    if not machine:
        raise HTTPException(status_code=404, detail="Machine not found")
    if (
        db.query(MaintenanceRecord)
        .filter(MaintenanceRecord.ticket_code == payload.ticket_code.strip().upper())
        .first()
    ):
        raise HTTPException(status_code=409, detail="Ticket code already exists")

    rec = MaintenanceRecord(
        ticket_code=payload.ticket_code.strip().upper(),
        machine_id=payload.machine_id,
        maintenance_type=payload.maintenance_type,
        title=payload.title.strip(),
        description=payload.description.strip(),
        technician_name=payload.technician_name.strip(),
        scheduled_date=payload.scheduled_date,
        cost=payload.cost,
        priority=payload.priority,
        status="scheduled",
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _serialize_maintenance(rec, machine)


@router.put("/{record_id}", response_model=MaintenanceOut)
def update_maintenance(
    record_id: int,
    payload: MaintenanceUpdate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager", "Engineer", "Supervisor")),
) -> MaintenanceOut:
    """Update maintenance status, technician, cost, or schedule."""
    rec = db.get(MaintenanceRecord, record_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Maintenance record not found")

    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(rec, k, v)

    machine = db.get(Machine, rec.machine_id)
    if rec.status == "completed" and rec.completed_date is None:
        rec.completed_date = datetime.now(timezone.utc)
        if machine and machine.status == "maintenance":
            machine.status = "operational"
            machine.health_score = max(machine.health_score, 90.0)
    elif rec.status == "in_progress" and machine:
        machine.status = "maintenance"

    db.commit()
    db.refresh(rec)
    return _serialize_maintenance(rec, machine)


@router.delete("/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_maintenance(
    record_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager")),
) -> None:
    """Delete a maintenance work order."""
    rec = db.get(MaintenanceRecord, record_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Maintenance record not found")
    db.delete(rec)
    db.commit()

