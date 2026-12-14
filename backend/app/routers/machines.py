import random
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import asc, desc, or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.models import Machine, User
from app.schemas.machine import MachineCreate, MachineOut, MachineUpdate

router = APIRouter(prefix="/machines", tags=["Machine Monitoring"])


def _compute_health_and_status(machine: Machine) -> tuple[float, str]:
    """Compute machine health score and status from sensor telemetry vs rated thresholds."""
    if machine.status == "maintenance":
        return machine.health_score, "maintenance"
    if machine.status == "offline":
        return 0.0, "offline"

    temp_ratio = machine.temperature / max(machine.rated_temp_max, 1.0)
    press_ratio = machine.pressure / max(machine.rated_pressure_max, 1.0)
    vib_ratio = machine.vibration / max(machine.rated_vibration_max, 0.1)

    penalty = (
        max(0.0, temp_ratio - 0.65) * 48.0
        + max(0.0, press_ratio - 0.7) * 42.0
        + max(0.0, vib_ratio - 0.45) * 52.0
    )
    health = round(max(5.0, min(99.5, 100.0 - penalty)), 1)
    if health >= 80.0:
        status_val = "operational"
    elif health >= 55.0:
        status_val = "warning"
    else:
        status_val = "critical"
    return health, status_val


@router.get("", response_model=List[MachineOut])
def list_machines(
    search: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    line: Optional[str] = Query(None),
    sort_by: str = Query("health_score"),
    sort_order: str = Query("asc"),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> List[MachineOut]:
    """List machines with search, status/line filters, and sorting."""
    query = db.query(Machine)

    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Machine.machine_code.ilike(term),
                Machine.name.ilike(term),
                Machine.machine_type.ilike(term),
                Machine.line.ilike(term),
            )
        )
    if status_filter and status_filter != "all":
        query = query.filter(Machine.status == status_filter)
    if line and line != "all":
        query = query.filter(Machine.line == line)

    allowed_sort = {
        "machine_code": Machine.machine_code,
        "temperature": Machine.temperature,
        "pressure": Machine.pressure,
        "vibration": Machine.vibration,
        "runtime_hours": Machine.runtime_hours,
        "downtime_hours": Machine.downtime_hours,
        "health_score": Machine.health_score,
        "status": Machine.status,
    }
    sort_col = allowed_sort.get(sort_by, Machine.health_score)
    order_fn = desc if sort_order.lower() == "desc" else asc
    machines = query.order_by(order_fn(sort_col)).all()
    return [MachineOut.model_validate(m) for m in machines]


@router.post("", response_model=MachineOut, status_code=status.HTTP_201_CREATED)
def create_machine(
    payload: MachineCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager", "Engineer")),
) -> MachineOut:
    """Register a new machine asset."""
    existing = (
        db.query(Machine)
        .filter(Machine.machine_code == payload.machine_code.strip().upper())
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Machine code already exists",
        )

    machine = Machine(
        machine_code=payload.machine_code.strip().upper(),
        name=payload.name.strip(),
        line=payload.line.strip(),
        machine_type=payload.machine_type.strip(),
        location=payload.location.strip(),
        temperature=payload.temperature,
        pressure=payload.pressure,
        vibration=payload.vibration,
        runtime_hours=payload.runtime_hours,
        downtime_hours=payload.downtime_hours,
        rated_temp_max=payload.rated_temp_max,
        rated_pressure_max=payload.rated_pressure_max,
        rated_vibration_max=payload.rated_vibration_max,
    )
    health, st = _compute_health_and_status(machine)
    machine.health_score = health
    machine.status = st
    db.add(machine)
    db.commit()
    db.refresh(machine)
    return MachineOut.model_validate(machine)


@router.get("/{machine_id}", response_model=MachineOut)
def get_machine(
    machine_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> MachineOut:
    """Get telemetry details for a specific machine."""
    machine = db.get(Machine, machine_id)
    if not machine:
        raise HTTPException(status_code=404, detail="Machine not found")
    return MachineOut.model_validate(machine)


@router.put("/{machine_id}", response_model=MachineOut)
def update_machine(
    machine_id: int,
    payload: MachineUpdate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager", "Engineer", "Supervisor")),
) -> MachineOut:
    """Update machine telemetry or status."""
    machine = db.get(Machine, machine_id)
    if not machine:
        raise HTTPException(status_code=404, detail="Machine not found")

    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(machine, k, v)

    if "health_score" not in data and any(
        k in data for k in ("temperature", "pressure", "vibration")
    ):
        health, st = _compute_health_and_status(machine)
        machine.health_score = health
        if "status" not in data:
            machine.status = st

    machine.last_telemetry_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(machine)
    return MachineOut.model_validate(machine)


@router.delete("/{machine_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_machine(
    machine_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager")),
) -> None:
    """Remove a machine asset from monitoring."""
    machine = db.get(Machine, machine_id)
    if not machine:
        raise HTTPException(status_code=404, detail="Machine not found")
    db.delete(machine)
    db.commit()


@router.post("/simulate-telemetry", response_model=List[MachineOut])
def simulate_live_telemetry(
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> List[MachineOut]:
    """Simulate a live IoT telemetry pulse across active machines."""
    machines = db.query(Machine).all()
    now = datetime.now(timezone.utc)
    for m in machines:
        if m.status in ("offline", "maintenance"):
            continue
        m.temperature = round(max(35.0, m.temperature + random.uniform(-1.4, 1.6)), 1)
        m.pressure = round(max(60.0, m.pressure + random.uniform(-3.0, 3.2)), 1)
        m.vibration = round(max(0.4, m.vibration + random.uniform(-0.18, 0.2)), 2)
        m.runtime_hours = round(m.runtime_hours + 0.25, 1)
        health, st = _compute_health_and_status(m)
        m.health_score = health
        m.status = st
        m.last_telemetry_at = now
    db.commit()
    return [MachineOut.model_validate(m) for m in machines]

