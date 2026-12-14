from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Report(Base):
    """Generated operational and predictive analytics reports (daily, weekly, monthly)."""

    __tablename__ = "reports"
    __table_args__ = (
        CheckConstraint(
            "report_type IN ('daily', 'weekly', 'monthly')",
            name="ck_reports_type",
        ),
        Index("ix_reports_type_created", "report_type", "created_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    report_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    report_type: Mapped[str] = mapped_column(String(32), default="daily", nullable=False)
    generated_by_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    summary_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    period_start: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    period_end: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    generated_by = relationship("User", back_populates="reports")

