from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import CheckConstraint, DateTime, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class QualityInspection(Base):
    """Batch quality inspections, defect tracking, scrap rate, and quality scores."""

    __tablename__ = "quality"
    __table_args__ = (
        CheckConstraint(
            "status IN ('passed', 'warning', 'failed')",
            name="ck_quality_status",
        ),
        CheckConstraint("sample_size > 0", name="ck_quality_sample"),
        CheckConstraint("defects_found >= 0", name="ck_quality_defects"),
        CheckConstraint("scrap_rate >= 0 AND scrap_rate <= 100", name="ck_quality_scrap"),
        CheckConstraint("quality_score >= 0 AND quality_score <= 100", name="ck_quality_score"),
        Index("ix_quality_machine_status", "machine_id", "status"),
        Index("ix_quality_inspected_at", "inspected_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    inspection_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    machine_id: Mapped[int] = mapped_column(
        ForeignKey("machines.id", ondelete="CASCADE"), nullable=False, index=True
    )
    production_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("production.id", ondelete="SET NULL"), nullable=True
    )
    inspector_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    batch_number: Mapped[str] = mapped_column(String(64), nullable=False)
    sample_size: Mapped[int] = mapped_column(Integer, nullable=False)
    defects_found: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    defect_type: Mapped[str] = mapped_column(String(64), default="None", nullable=False)
    scrap_rate: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    quality_score: Mapped[float] = mapped_column(Float, default=100.0, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="passed", nullable=False)
    notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    inspected_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    machine = relationship("Machine", back_populates="quality_inspections")
    production_order = relationship("ProductionOrder", back_populates="quality_inspections")
    inspector = relationship("User", back_populates="inspections")

