from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, DateTime, Float, Index, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Machine(Base):
    """Industrial manufacturing equipment and real-time sensor telemetry."""

    __tablename__ = "machines"
    __table_args__ = (
        CheckConstraint(
            "status IN ('operational', 'warning', 'critical', 'maintenance', 'offline')",
            name="ck_machines_status",
        ),
        CheckConstraint("health_score >= 0 AND health_score <= 100", name="ck_machines_health"),
        CheckConstraint("temperature >= 0", name="ck_machines_temp"),
        CheckConstraint("pressure >= 0", name="ck_machines_pressure"),
        CheckConstraint("vibration >= 0", name="ck_machines_vibration"),
        CheckConstraint("runtime_hours >= 0", name="ck_machines_runtime"),
        CheckConstraint("downtime_hours >= 0", name="ck_machines_downtime"),
        Index("ix_machines_status_health", "status", "health_score"),
        Index("ix_machines_line", "line"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    machine_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    line: Mapped[str] = mapped_column(String(64), nullable=False)
    machine_type: Mapped[str] = mapped_column(String(64), nullable=False)
    location: Mapped[str] = mapped_column(String(64), default="Plant Floor A", nullable=False)
    temperature: Mapped[float] = mapped_column(Float, default=65.0, nullable=False)
    pressure: Mapped[float] = mapped_column(Float, default=110.0, nullable=False)
    vibration: Mapped[float] = mapped_column(Float, default=1.8, nullable=False)
    runtime_hours: Mapped[float] = mapped_column(Float, default=100.0, nullable=False)
    downtime_hours: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="operational", nullable=False)
    health_score: Mapped[float] = mapped_column(Float, default=95.0, nullable=False)
    rated_temp_max: Mapped[float] = mapped_column(Float, default=85.0, nullable=False)
    rated_pressure_max: Mapped[float] = mapped_column(Float, default=145.0, nullable=False)
    rated_vibration_max: Mapped[float] = mapped_column(Float, default=4.5, nullable=False)
    last_telemetry_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    production_orders = relationship(
        "ProductionOrder", back_populates="machine", cascade="all, delete-orphan"
    )
    maintenance_records = relationship(
        "MaintenanceRecord", back_populates="machine", cascade="all, delete-orphan"
    )
    quality_inspections = relationship(
        "QualityInspection", back_populates="machine", cascade="all, delete-orphan"
    )
    alerts = relationship(
        "Alert", back_populates="machine", cascade="all, delete-orphan"
    )
    predictions = relationship(
        "Prediction", back_populates="machine", cascade="all, delete-orphan"
    )

