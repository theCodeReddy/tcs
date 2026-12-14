import csv
from datetime import datetime, timedelta, timezone
import io
import json
from typing import Any, Dict, List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.models import (
    Alert,
    InventoryItem,
    Machine,
    MaintenanceRecord,
    Prediction,
    ProductionOrder,
    QualityInspection,
    Report,
    User,
)
from app.schemas.report import ReportCreate, ReportOut

router = APIRouter(prefix="/reports", tags=["Reports & Analytics"])


def _serialize_report(r: Report) -> ReportOut:
    try:
        summary = json.loads(r.summary_json or "{}")
    except json.JSONDecodeError:
        summary = {}
    return ReportOut(
        id=r.id,
        report_code=r.report_code,
        title=r.title,
        report_type=r.report_type,  # type: ignore[arg-type]
        generated_by_id=r.generated_by_id,
        summary=summary,
        period_start=r.period_start,
        period_end=r.period_end,
        created_at=r.created_at,
    )


def _compute_snapshot(db: Session) -> Dict[str, Any]:
    machines = db.query(Machine).all()
    orders = db.query(ProductionOrder).all()
    maintenance = db.query(MaintenanceRecord).all()
    quality = db.query(QualityInspection).all()
    alerts = db.query(Alert).all()
    inventory = db.query(InventoryItem).all()

    total_target = sum(o.target_quantity for o in orders)
    total_actual = sum(o.actual_output for o in orders)

    return {
        "total_machines": len(machines),
        "avg_health_score": round(
            sum(m.health_score for m in machines) / len(machines), 1
        )
        if machines
        else 0.0,
        "production_efficiency": round((total_actual / total_target) * 100, 1)
        if total_target
        else 0.0,
        "total_units_produced": total_actual,
        "maintenance_cost_total": round(sum(m.cost for m in maintenance), 2),
        "quality_score_avg": round(
            sum(q.quality_score for q in quality) / len(quality), 1
        )
        if quality
        else 100.0,
        "scrap_rate_avg": round(
            sum(q.scrap_rate for q in quality) / len(quality), 2
        )
        if quality
        else 0.0,
        "active_critical_alerts": sum(
            1 for a in alerts if a.status == "active" and a.severity == "critical"
        ),
        "shortage_items": sum(1 for i in inventory if i.status != "in_stock"),
    }


@router.get("", response_model=List[ReportOut])
def list_reports(
    report_type: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> List[ReportOut]:
    """List generated daily, weekly, and monthly reports."""
    query = db.query(Report)
    if report_type and report_type != "all":
        query = query.filter(Report.report_type == report_type)
    rows = query.order_by(Report.created_at.desc()).all()
    return [_serialize_report(r) for r in rows]


@router.get("/analytics")
def get_analytics_overview(
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """Return cross-module analytics datasets for reporting charts."""
    machines = db.query(Machine).order_by(Machine.machine_code.asc()).all()
    maintenance = db.query(MaintenanceRecord).all()
    preds = db.query(Prediction).order_by(Prediction.created_at.desc()).all()

    latest_pred: Dict[int, Prediction] = {}
    for p in preds:
        if p.machine_id not in latest_pred:
            latest_pred[p.machine_id] = p

    machine_analytics = [
        {
            "machine_code": m.machine_code,
            "health_score": m.health_score,
            "downtime_hours": m.downtime_hours,
            "failure_risk": round(
                (latest_pred[m.id].failure_probability * 100) if m.id in latest_pred else 0.0,
                1,
            ),
        }
        for m in machines
    ]

    cost_by_type: Dict[str, float] = {}
    for rec in maintenance:
        cost_by_type[rec.maintenance_type] = (
            cost_by_type.get(rec.maintenance_type, 0.0) + rec.cost
        )

    maintenance_costs = [
        {"type": k.title(), "cost": round(v, 2)} for k, v in cost_by_type.items()
    ]

    return {
        "snapshot": _compute_snapshot(db),
        "machine_analytics": machine_analytics,
        "maintenance_costs": maintenance_costs,
    }


@router.post("", response_model=ReportOut, status_code=status.HTTP_201_CREATED)
def generate_report(
    payload: ReportCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin", "Manager", "Engineer", "Supervisor")),
) -> ReportOut:
    """Generate and persist a live daily, weekly, or monthly report snapshot."""
    now = datetime.now(timezone.utc)
    days_delta = 1 if payload.report_type == "daily" else 7 if payload.report_type == "weekly" else 30
    prefix = payload.report_type[0].upper()

    snapshot = _compute_snapshot(db)
    report = Report(
        report_code=f"RPT-{prefix}-{uuid.uuid4().hex[:6].upper()}",
        title=payload.title.strip(),
        report_type=payload.report_type,
        generated_by_id=current_user.id,
        summary_json=json.dumps(snapshot),
        period_start=now - timedelta(days=days_delta),
        period_end=now,
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return _serialize_report(report)


@router.get("/{report_id}/export/csv")
def export_report_csv(
    report_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> StreamingResponse:
    """Export report summary and fleet telemetry snapshot as CSV."""
    report = db.get(Report, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    summary = json.loads(report.summary_json or "{}")
    machines = db.query(Machine).order_by(Machine.machine_code.asc()).all()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Report Code", report.report_code])
    writer.writerow(["Title", report.title])
    writer.writerow(["Type", report.report_type.title()])
    writer.writerow(["Generated At", report.created_at.isoformat()])
    writer.writerow([])
    writer.writerow(["Metric", "Value"])
    for k, v in summary.items():
        writer.writerow([k.replace("_", " ").title(), v])
    writer.writerow([])
    writer.writerow(
        ["Machine Code", "Name", "Line", "Status", "Health Score (%)", "Temp (C)", "Pressure (bar)", "Vibration (mm/s)"]
    )
    for m in machines:
        writer.writerow(
            [
                m.machine_code,
                m.name,
                m.line,
                m.status,
                m.health_score,
                m.temperature,
                m.pressure,
                m.vibration,
            ]
        )

    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": f'attachment; filename="{report.report_code}.csv"'
        },
    )


@router.get("/{report_id}/export/pdf")
def export_report_pdf(
    report_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> StreamingResponse:
    """Export formatted executive report as a downloadable PDF."""
    report = db.get(Report, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    summary = json.loads(report.summary_json or "{}")
    machines = db.query(Machine).order_by(Machine.health_score.asc()).all()

    pdf_buf = io.BytesIO()
    doc = SimpleDocTemplate(pdf_buf, pagesize=letter)
    styles = getSampleStyleSheet()
    elements = [
        Paragraph("AI-Enabled Production Disruption Early Warning System", styles["Title"]),
        Spacer(1, 8),
        Paragraph(f"<b>Report:</b> {report.title} ({report.report_code})", styles["Heading2"]),
        Paragraph(
            f"<b>Cadence:</b> {report.report_type.title()} | <b>Generated:</b> {report.created_at.strftime('%Y-%m-%d %H:%M UTC')}",
            styles["Normal"],
        ),
        Spacer(1, 14),
        Paragraph("Executive KPI Snapshot", styles["Heading3"]),
    ]

    kpi_rows = [["KPI Metric", "Value"]] + [
        [k.replace("_", " ").title(), str(v)] for k, v in summary.items()
    ]
    kpi_table = Table(kpi_rows, colWidths=[260, 180])
    kpi_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e293b")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.extend([kpi_table, Spacer(1, 16), Paragraph("Machine Health & Risk Overview", styles["Heading3"])])

    machine_rows = [["Code", "Asset", "Status", "Health %", "Temp", "Vib"]] + [
        [
            m.machine_code,
            m.name[:28],
            m.status.upper(),
            f"{m.health_score:.1f}%",
            f"{m.temperature:.1f}C",
            f"{m.vibration:.2f}",
        ]
        for m in machines
    ]
    m_table = Table(machine_rows, colWidths=[65, 165, 80, 65, 55, 50])
    m_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2563eb")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(m_table)

    doc.build(elements)
    pdf_buf.seek(0)
    return StreamingResponse(
        pdf_buf,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{report.report_code}.pdf"'
        },
    )

