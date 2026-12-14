from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import CheckConstraint, DateTime, Float, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class ProductionOrder(Base):
    """Manufacturing production order tracking targets, actuals, shift, and efficiency."""

    __tablename__ = "production"
    __table_args__ = (
        CheckConstraint(
            "shift IN ('Morning', 'Afternoon', 'Night')",
            name="ck_production_shift",
        ),
        CheckConstraint(
            "status IN ('scheduled', 'in_progress', 'completed', 'delayed', 'halted')",
            name="ck_production_status",
        ),
        CheckConstraint("target_quantity > 0", name="ck_production_target"),
        CheckConstraint("actual_output >= 0", name="ck_production_output"),
        CheckConstraint("efficiency >= 0 AND efficiency <= 150", name="ck_production_efficiency"),
        Index("ix_production_machine_shift", "machine_id", "shift"),
        Index("ix_production_status", "status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    order_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    machine_id: Mapped[int] = mapped_column(
        ForeignKey("machines.id", ondelete="CASCADE"), nullable=False, index=True
    )
    product_name: Mapped[str] = mapped_column(String(120), nullable=False)
    target_quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    actual_output: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    shift: Mapped[str] = mapped_column(String(32), default="Morning", nullable=False)
    efficiency: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="in_progress", nullable=False)
    supervisor_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    scheduled_start: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    scheduled_end: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    machine = relationship("Machine", back_populates="production_orders")
    supervisor = relationship("User", back_populates="production_orders")
    quality_inspections = relationship("QualityInspection", back_populates="production_order")

