from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, CheckConstraint, DateTime, Index, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    """Platform user supporting Role-Based Access Control and Workforce assignment."""

    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(
            "role IN ('Admin', 'Manager', 'Engineer', 'Supervisor')",
            name="ck_users_role",
        ),
        CheckConstraint(
            "shift IN ('Morning', 'Afternoon', 'Night')",
            name="ck_users_shift",
        ),
        CheckConstraint(
            "theme_preference IN ('light', 'dark')",
            name="ck_users_theme",
        ),
        Index("ix_users_role_active", "role", "is_active"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    email: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(32), default="Engineer", nullable=False)
    department: Mapped[str] = mapped_column(String(64), default="Operations", nullable=False)
    shift: Mapped[str] = mapped_column(String(32), default="Morning", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notification_email: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notification_critical_only: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    theme_preference: Mapped[str] = mapped_column(String(16), default="dark", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    production_orders = relationship("ProductionOrder", back_populates="supervisor")
    maintenance_tasks = relationship("MaintenanceRecord", back_populates="assigned_user")
    inspections = relationship("QualityInspection", back_populates="inspector")
    acknowledged_alerts = relationship("Alert", back_populates="acknowledger")
    reports = relationship("Report", back_populates="generated_by")


class SystemSetting(Base):
    """Persistent global plant and AI threshold settings."""

    __tablename__ = "system_settings"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    key: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    value: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(64), default="general", nullable=False)
    description: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

