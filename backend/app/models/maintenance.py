from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import CheckConstraint, DateTime, Float, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class MaintenanceRecord(Base):
    """Scheduled, preventive, corrective, and AI-triggered maintenance work orders."""

    __tablename__ = "maintenance"
    __table_args__ = (
        CheckConstraint(
            "maintenance_type IN ('preventive', 'corrective', 'predictive')",
            name="ck_maintenance_type",
        ),
        CheckConstraint(
            "status IN ('scheduled', 'in_progress', 'completed', 'overdue')",
            name="ck_maintenance_status",
        ),
        CheckConstraint(
            "priority IN ('low', 'medium', 'high', 'critical')",
            name="ck_maintenance_priority",
        ),
        CheckConstraint("cost >= 0", name="ck_maintenance_cost"),
        Index("ix_maintenance_machine_status", "machine_id", "status"),
        Index("ix_maintenance_scheduled_date", "scheduled_date"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    ticket_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    machine_id: Mapped[int] = mapped_column(
        ForeignKey("machines.id", ondelete="CASCADE"), nullable=False, index=True
    )
    maintenance_type: Mapped[str] = mapped_column(String(32), default="preventive", nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    technician_name: Mapped[str] = mapped_column(String(120), nullable=False)
    assigned_to_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    scheduled_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    completed_date: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    cost: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="scheduled", nullable=False)
    priority: Mapped[str] = mapped_column(String(32), default="medium", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    machine = relationship("Machine", back_populates="maintenance_records")
    assigned_user = relationship("User", back_populates="maintenance_tasks")

