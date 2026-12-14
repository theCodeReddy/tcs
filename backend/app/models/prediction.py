from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, DateTime, Float, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Prediction(Base):
    """AI predictive failure risk, root cause analysis, and recommended actions."""

    __tablename__ = "predictions"
    __table_args__ = (
        CheckConstraint(
            "risk_level IN ('Low', 'Medium', 'High', 'Critical')",
            name="ck_predictions_risk_level",
        ),
        CheckConstraint(
            "failure_probability >= 0 AND failure_probability <= 1",
            name="ck_predictions_probability",
        ),
        CheckConstraint(
            "predicted_health_score >= 0 AND predicted_health_score <= 100",
            name="ck_predictions_health",
        ),
        Index("ix_predictions_machine_created", "machine_id", "created_at"),
        Index("ix_predictions_risk_level", "risk_level"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    machine_id: Mapped[int] = mapped_column(
        ForeignKey("machines.id", ondelete="CASCADE"), nullable=False, index=True
    )
    failure_probability: Mapped[float] = mapped_column(Float, nullable=False)
    risk_level: Mapped[str] = mapped_column(String(32), nullable=False)
    predicted_health_score: Mapped[float] = mapped_column(Float, nullable=False)
    estimated_rul_hours: Mapped[float] = mapped_column(Float, nullable=False)
    root_cause: Mapped[str] = mapped_column(Text, nullable=False)
    contributing_factors: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    recommendation: Mapped[str] = mapped_column(Text, nullable=False)
    model_version: Mapped[str] = mapped_column(String(32), default="rf-ews-v1.0", nullable=False)
    confidence_score: Mapped[float] = mapped_column(Float, default=0.92, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    machine = relationship("Machine", back_populates="predictions")

