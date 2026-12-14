from datetime import datetime, timezone
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.models import Alert, InventoryItem, User
from app.schemas.inventory import InventoryCreate, InventoryOut, InventoryUpdate

router = APIRouter(prefix="/inventory", tags=["Inventory"])


def _compute_stock_status(quantity: float, min_threshold: float, reorder_point: float) -> str:
    if quantity <= 0:
        return "out_of_stock"
    if quantity <= min_threshold * 0.6:
        return "critical"
    if quantity <= reorder_point:
        return "low_stock"
    return "in_stock"


@router.get("", response_model=List[InventoryOut])
def list_inventory(
    search: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> List[InventoryOut]:
    """List raw materials and spare parts with search, category, and shortage filters."""
    query = db.query(InventoryItem)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                InventoryItem.sku.ilike(term),
                InventoryItem.material_name.ilike(term),
                InventoryItem.supplier_name.ilike(term),
            )
        )
    if category and category != "all":
        query = query.filter(InventoryItem.category == category)
    if status_filter and status_filter != "all":
        query = query.filter(InventoryItem.status == status_filter)

    items = query.order_by(InventoryItem.quantity.asc()).all()
    return [InventoryOut.model_validate(i) for i in items]


@router.post("", response_model=InventoryOut, status_code=status.HTTP_201_CREATED)
def create_inventory_item(
    payload: InventoryCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager", "Engineer", "Supervisor")),
) -> InventoryOut:
    """Create a new inventory SKU and evaluate shortage status."""
    sku_clean = payload.sku.strip().upper()
    if db.query(InventoryItem).filter(InventoryItem.sku == sku_clean).first():
        raise HTTPException(status_code=409, detail="SKU already exists")

    item_status = _compute_stock_status(
        payload.quantity, payload.min_threshold, payload.reorder_point
    )
    item = InventoryItem(
        sku=sku_clean,
        material_name=payload.material_name.strip(),
        category=payload.category.strip(),
        quantity=payload.quantity,
        unit=payload.unit.strip(),
        min_threshold=payload.min_threshold,
        reorder_point=payload.reorder_point,
        unit_cost=payload.unit_cost,
        supplier_name=payload.supplier_name.strip(),
        supplier_contact=payload.supplier_contact.strip(),
        lead_time_days=payload.lead_time_days,
        status=item_status,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return InventoryOut.model_validate(item)


@router.put("/{item_id}", response_model=InventoryOut)
def update_inventory_item(
    item_id: int,
    payload: InventoryUpdate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager", "Engineer", "Supervisor")),
) -> InventoryOut:
    """Update stock level or supplier thresholds and generate shortage alert if critical."""
    item = db.get(InventoryItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Inventory item not found")

    prev_qty = item.quantity
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(item, k, v)

    if item.quantity > prev_qty:
        item.last_restocked_at = datetime.now(timezone.utc)

    new_status = _compute_stock_status(
        item.quantity, item.min_threshold, item.reorder_point
    )
    item.status = new_status

    if new_status in ("critical", "out_of_stock"):
        alert = Alert(
            alert_code=f"ALT-{uuid.uuid4().hex[:6].upper()}",
            machine_id=None,
            source="inventory",
            severity="critical" if new_status == "out_of_stock" else "warning",
            title=f"Stock Shortage ({new_status.replace('_', ' ').title()}): {item.material_name}",
            message=f"SKU {item.sku} quantity is {item.quantity} {item.unit} (threshold: {item.min_threshold}). Supplier: {item.supplier_name}.",
            status="active",
        )
        db.add(alert)

    db.commit()
    db.refresh(item)
    return InventoryOut.model_validate(item)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_inventory_item(
    item_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_roles("Admin", "Manager")),
) -> None:
    """Delete an inventory SKU."""
    item = db.get(InventoryItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Inventory item not found")
    db.delete(item)
    db.commit()

