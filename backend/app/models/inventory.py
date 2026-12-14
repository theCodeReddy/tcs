from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, DateTime, Float, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class InventoryItem(Base):
    """Raw materials, spare parts, stock levels, suppliers, and shortage status."""

    __tablename__ = "inventory"
    __table_args__ = (
        CheckConstraint(
            "status IN ('in_stock', 'low_stock', 'critical', 'out_of_stock')",
            name="ck_inventory_status",
        ),
        CheckConstraint("quantity >= 0", name="ck_inventory_quantity"),
        CheckConstraint("min_threshold >= 0", name="ck_inventory_threshold"),
        CheckConstraint("unit_cost >= 0", name="ck_inventory_cost"),
        Index("ix_inventory_category_status", "category", "status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    sku: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    material_name: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    quantity: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    unit: Mapped[str] = mapped_column(String(32), default="units", nullable=False)
    min_threshold: Mapped[float] = mapped_column(Float, default=50.0, nullable=False)
    reorder_point: Mapped[float] = mapped_column(Float, default=80.0, nullable=False)
    unit_cost: Mapped[float] = mapped_column(Float, default=10.0, nullable=False)
    supplier_name: Mapped[str] = mapped_column(String(120), nullable=False)
    supplier_contact: Mapped[str] = mapped_column(String(120), default="supply@industrial-partner.com", nullable=False)
    lead_time_days: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="in_stock", nullable=False)
    last_restocked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

