from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.models import Machine, ProductionOrder, User
from app.schemas.production import (
    ProductionOrderCreate,
    ProductionOrderOut,
    ProductionOrderUpdate,
)

router = APIRouter(prefix="/production", tags=["Production"])


def _serialize_order(order: ProductionOrder, machine: Machine | None) -> ProductionOrderOut:
    return ProductionOrderOut(
        id=order.id,
        order_code=order.order_code,
        machine_id=order.machine_id,
        machine_code=machine.machine_code if machine else None,
        machine_name=machine.name if machine else None,
        product_name=order.product_name,
        target_quantity=order.target_quantity,
        actual_output=order.actual_output,
        shift=order.shift,  # type: ignore[arg-type]
        efficiency=order.efficiency,
        status=order.status,  # type: ignore[arg-type]
        supervisor_id=order.supervisor_id,
        scheduled_start=order.scheduled_start,
        scheduled_end=order.scheduled_end,
        created_at=order.created_at,
    )


@router.get("", response_model=List[ProductionOrderOut])
def list_production_orders(
    shift: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> List[ProductionOrderOut]:
    """List production orders with shift, status, and keyword filters."""
    query = db.query(ProductionOrder)
    if shift and shift != "all":
        query = query.filter(ProductionOrder.shift == shift)
    if status_filter and status_filter != "all":
        query = query.filter(ProductionOrder.status == status_filter)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                ProductionOrder.order_code.ilike(term),
                ProductionOrder.product_name.ilike(term),
            )
        )

    orders = query.order_by(ProductionOrder.created_at.desc()).all()
    machine_map = {m.id: m for m in db.query(Machine).all()}
    return [_serialize_order(o, machine_map.get(o.machine_id)) for o in orders]


@router.post("", response_model=ProductionOrderOut, status_code=status.HTTP_201_CREATED)
def create_production_order(
    payload: ProductionOrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin", "Manager", "Supervisor", "Engineer")),
) -> ProductionOrderOut:
    """Create a new production order and compute initial efficiency."""
    machine = db.get(Machine, payload.machine_id)
    if not machine:
        raise HTTPException(status_code=404, detail="Target machine not found")
    if (
        db.query(ProductionOrder)
        .filter(ProductionOrder.order_code == payload.order_code.strip().upper())
        .first()
    ):
        raise HTTPException(status_code=409, detail="Order code already exists")

    now = datetime.now(timezone.utc)
    eff = min(150.0, round((payload.actual_output / payload.target_quantity) * 100, 1))
    order = ProductionOrder(
        order_code=payload.order_code.strip().upper(),
        machine_id=payload.machine_id,
        product_name=payload.product_name.strip(),
        target_quantity=payload.target_quantity,
        actual_output=payload.actual_output,
        shift=payload.shift,
        efficiency=eff,
        status=payload.status,
        supervisor_id=current_user.id,
        scheduled_start=payload.scheduled_start or now,
        scheduled_end=payload.scheduled_end or (now + timedelta(hours=8)),
    )
    db.add(order)
    db.commit()
    db.refresh(order)
    return _serialize_order(order, machine)


@router.put("/{order_id}", response_model=ProductionOrderOut)
def update_production_order(
    order_id: int,
    payload: ProductionOrderUpdate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager", "Supervisor", "Engineer")),
) -> ProductionOrderOut:
    """Update output, target, shift, or status and recalculate efficiency."""
    order = db.get(ProductionOrder, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Production order not found")

    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(order, k, v)

    order.efficiency = min(
        150.0, round((order.actual_output / max(order.target_quantity, 1)) * 100, 1)
    )
    if order.actual_output >= order.target_quantity and payload.status is None:
        order.status = "completed"

    db.commit()
    db.refresh(order)
    machine = db.get(Machine, order.machine_id)
    return _serialize_order(order, machine)


@router.delete("/{order_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_production_order(
    order_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager")),
) -> None:
    """Delete a production order."""
    order = db.get(ProductionOrder, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Production order not found")
    db.delete(order)
    db.commit()

