from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.models import Alert, Machine, QualityInspection, User
from app.schemas.quality import QualityCreate, QualityOut, QualityUpdate

router = APIRouter(prefix="/quality", tags=["Quality Control"])


def _compute_quality_metrics(sample_size: int, defects_found: int) -> tuple[float, float, str]:
    scrap_rate = round(min(100.0, (defects_found / max(sample_size, 1)) * 100.0), 2)
    quality_score = round(max(0.0, 100.0 - scrap_rate * 2.0), 1)
    if scrap_rate >= 8.0:
        st = "failed"
    elif scrap_rate >= 3.5:
        st = "warning"
    else:
        st = "passed"
    return scrap_rate, quality_score, st


def _serialize_quality(
    q: QualityInspection, machine: Machine | None
) -> QualityOut:
    return QualityOut(
        id=q.id,
        inspection_code=q.inspection_code,
        machine_id=q.machine_id,
        machine_code=machine.machine_code if machine else None,
        machine_name=machine.name if machine else None,
        production_id=q.production_id,
        inspector_id=q.inspector_id,
        batch_number=q.batch_number,
        sample_size=q.sample_size,
        defects_found=q.defects_found,
        defect_type=q.defect_type,
        scrap_rate=q.scrap_rate,
        quality_score=q.quality_score,
        status=q.status,  # type: ignore[arg-type]
        notes=q.notes,
        inspected_at=q.inspected_at,
    )


@router.get("", response_model=List[QualityOut])
def list_quality_inspections(
    status_filter: Optional[str] = Query(None, alias="status"),
    machine_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> List[QualityOut]:
    """List quality inspections with status and machine filtering."""
    query = db.query(QualityInspection)
    if status_filter and status_filter != "all":
        query = query.filter(QualityInspection.status == status_filter)
    if machine_id is not None:
        query = query.filter(QualityInspection.machine_id == machine_id)

    rows = query.order_by(QualityInspection.inspected_at.desc()).all()
    machine_map = {m.id: m for m in db.query(Machine).all()}
    return [_serialize_quality(q, machine_map.get(q.machine_id)) for q in rows]


@router.post("", response_model=QualityOut, status_code=status.HTTP_201_CREATED)
def create_quality_inspection(
    payload: QualityCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin", "Manager", "Engineer", "Supervisor")),
) -> QualityOut:
    """Log a new batch quality inspection and auto-calculate scrap rate and score."""
    machine = db.get(Machine, payload.machine_id)
    if not machine:
        raise HTTPException(status_code=404, detail="Machine not found")
    code = payload.inspection_code.strip().upper()
    if (
        db.query(QualityInspection)
        .filter(QualityInspection.inspection_code == code)
        .first()
    ):
        raise HTTPException(status_code=409, detail="Inspection code already exists")
    if payload.defects_found > payload.sample_size:
        raise HTTPException(
            status_code=422, detail="Defects found cannot exceed sample size"
        )

    scrap_rate, quality_score, st = _compute_quality_metrics(
        payload.sample_size, payload.defects_found
    )

    inspection = QualityInspection(
        inspection_code=code,
        machine_id=payload.machine_id,
        production_id=payload.production_id,
        inspector_id=current_user.id,
        batch_number=payload.batch_number.strip(),
        sample_size=payload.sample_size,
        defects_found=payload.defects_found,
        defect_type=payload.defect_type.strip() or "None",
        scrap_rate=scrap_rate,
        quality_score=quality_score,
        status=st,
        notes=payload.notes.strip(),
    )
    db.add(inspection)

    if st in ("warning", "failed"):
        alert = Alert(
            alert_code=f"ALT-{uuid.uuid4().hex[:6].upper()}",
            machine_id=machine.id,
            source="quality",
            severity="critical" if st == "failed" else "warning",
            title=f"Quality {st.upper()} on {machine.machine_code} ({payload.batch_number})",
            message=f"Scrap rate {scrap_rate}% ({payload.defects_found}/{payload.sample_size} defects: {payload.defect_type}).",
            status="active",
        )
        db.add(alert)

    db.commit()
    db.refresh(inspection)
    return _serialize_quality(inspection, machine)


@router.put("/{inspection_id}", response_model=QualityOut)
def update_quality_inspection(
    inspection_id: int,
    payload: QualityUpdate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager", "Engineer", "Supervisor")),
) -> QualityOut:
    """Update inspection counts and recalculate scrap rate and quality score."""
    inspection = db.get(QualityInspection, inspection_id)
    if not inspection:
        raise HTTPException(status_code=404, detail="Inspection record not found")

    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(inspection, k, v)

    if inspection.defects_found > inspection.sample_size:
        raise HTTPException(
            status_code=422, detail="Defects found cannot exceed sample size"
        )

    scrap_rate, quality_score, st = _compute_quality_metrics(
        inspection.sample_size, inspection.defects_found
    )
    inspection.scrap_rate = scrap_rate
    inspection.quality_score = quality_score
    inspection.status = st

    db.commit()
    db.refresh(inspection)
    machine = db.get(Machine, inspection.machine_id)
    return _serialize_quality(inspection, machine)


@router.delete("/{inspection_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_quality_inspection(
    inspection_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager")),
) -> None:
    """Delete a quality inspection record."""
    inspection = db.get(QualityInspection, inspection_id)
    if not inspection:
        raise HTTPException(status_code=404, detail="Inspection record not found")
    db.delete(inspection)
    db.commit()

