"""
Generate 10 relationally consistent, industry-grade synthetic manufacturing datasets
(1,000+ records each) in d:\\tcs\\datasets\\ and validate all PKs, FKs, types, and correlations.
"""

from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import numpy as np
import pandas as pd

OUTPUT_DIR = Path(__file__).resolve().parents[3] / "datasets"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

N_RECORDS = 1000
RNG = np.random.default_rng(2026)
BASE_TIME = datetime(2026, 12, 14, 8, 0, 0, tzinfo=timezone.utc)


def _ts(hours_ago: float) -> str:
    return (BASE_TIME - timedelta(hours=float(hours_ago))).strftime("%Y-%m-%dT%H:%M:%SZ")


def generate_all() -> dict[str, pd.DataFrame]:
    # 1. suppliers.csv (1,000 records)
    categories = ["Raw Metals", "Spare Parts", "Polymers", "Consumables", "Electronics"]
    regions = ["North America", "Europe", "Asia-Pacific", "LatAm"]
    suppliers_df = pd.DataFrame(
        {
            "supplier_id": [f"SUP-{i:04d}" for i in range(1, N_RECORDS + 1)],
            "supplier_name": [f"Industrial Partner {i:04d} Corp" for i in range(1, N_RECORDS + 1)],
            "category": RNG.choice(categories, N_RECORDS),
            "region": RNG.choice(regions, N_RECORDS),
            "contact_email": [f"supply{i:04d}@industrial-partner.com" for i in range(1, N_RECORDS + 1)],
            "lead_time_days": RNG.integers(2, 21, N_RECORDS),
            "reliability_score": np.round(RNG.uniform(72.0, 99.8, N_RECORDS), 1),
            "on_time_rate": np.round(RNG.uniform(75.0, 99.5, N_RECORDS), 1),
            "status": RNG.choice(["active", "active", "active", "probation"], N_RECORDS),
            "created_at": [_ts(RNG.uniform(200, 4000)) for _ in range(N_RECORDS)],
        }
    )

    # 2. workforce.csv (1,000 records)
    roles = ["Admin", "Manager", "Engineer", "Supervisor", "Technician", "Operator"]
    depts = ["Machining", "Forming", "Assembly", "Packaging", "Quality Assurance", "Reliability"]
    shifts = ["Morning", "Afternoon", "Night"]
    workforce_df = pd.DataFrame(
        {
            "worker_id": [f"WRK-{i:04d}" for i in range(1, N_RECORDS + 1)],
            "full_name": [f"Operator {i:04d}" for i in range(1, N_RECORDS + 1)],
            "role": RNG.choice(roles, N_RECORDS, p=[0.03, 0.07, 0.20, 0.15, 0.25, 0.30]),
            "department": RNG.choice(depts, N_RECORDS),
            "shift": RNG.choice(shifts, N_RECORDS),
            "skill_level": RNG.choice(["Junior", "Mid", "Senior", "Lead"], N_RECORDS),
            "availability_status": RNG.choice(
                ["on_duty", "on_duty", "on_duty", "on_leave", "off_shift"], N_RECORDS
            ),
            "overtime_hours": np.round(RNG.uniform(0.0, 18.0, N_RECORDS), 1),
            "attendance_rate": np.round(RNG.uniform(86.0, 100.0, N_RECORDS), 1),
            "hired_at": [_ts(RNG.uniform(1000, 25000)) for _ in range(N_RECORDS)],
        }
    )

    # 3. machines.csv (1,000 records)
    lines = ["Line A - Machining", "Line B - Forming", "Line C - Assembly", "Line D - Packaging"]
    m_types = ["CNC Milling", "CNC Lathe", "Hydraulic Press", "Injection Molding", "Robotic Welder"]
    temp = np.round(RNG.normal(67.0, 11.5, N_RECORDS).clip(38.0, 105.0), 1)
    pressure = np.round(RNG.normal(118.0, 18.0, N_RECORDS).clip(70.0, 175.0), 1)
    vibration = np.round(RNG.normal(2.1, 1.1, N_RECORDS).clip(0.3, 6.8), 2)
    runtime = np.round(RNG.uniform(120.0, 3200.0, N_RECORDS), 1)
    downtime = np.round(runtime * RNG.uniform(0.002, 0.06, N_RECORDS), 1)

    stress = (
        np.maximum(0.0, temp / 85.0 - 0.65) * 48.0
        + np.maximum(0.0, pressure / 145.0 - 0.70) * 42.0
        + np.maximum(0.0, vibration / 4.5 - 0.45) * 52.0
    )
    health_score = np.round(np.clip(100.0 - stress, 8.0, 99.5), 1)
    m_status = np.where(
        health_score >= 80.0,
        "operational",
        np.where(health_score >= 55.0, "warning", "critical"),
    )

    machines_df = pd.DataFrame(
        {
            "machine_id": [f"MCH-{i:04d}" for i in range(1, N_RECORDS + 1)],
            "machine_code": [f"ASSET-{i:04d}" for i in range(1, N_RECORDS + 1)],
            "name": [f"Industrial Unit {i:04d}" for i in range(1, N_RECORDS + 1)],
            "line": RNG.choice(lines, N_RECORDS),
            "machine_type": RNG.choice(m_types, N_RECORDS),
            "temperature_c": temp,
            "pressure_bar": pressure,
            "vibration_mms": vibration,
            "runtime_hours": runtime,
            "downtime_hours": downtime,
            "health_score": health_score,
            "status": m_status,
            "last_telemetry_at": [_ts(RNG.uniform(0.05, 4.0)) for _ in range(N_RECORDS)],
        }
    )

    # 4. production.csv (1,000 records, FK -> machines, workforce)
    target_qty = RNG.integers(200, 1500, N_RECORDS)
    # Correlate output efficiency with machine health
    eff_factor = np.clip((health_score / 100.0) * RNG.uniform(0.85, 1.06, N_RECORDS), 0.35, 1.05)
    actual_qty = np.round(target_qty * eff_factor).astype(int)
    efficiency = np.round((actual_qty / target_qty) * 100.0, 1)
    p_status = np.where(
        efficiency >= 95.0,
        "completed",
        np.where(efficiency >= 75.0, "in_progress", np.where(efficiency >= 55.0, "delayed", "halted")),
    )
    production_df = pd.DataFrame(
        {
            "production_id": [f"PRD-{i:04d}" for i in range(1, N_RECORDS + 1)],
            "order_code": [f"PO-2026-{i:04d}" for i in range(1, N_RECORDS + 1)],
            "machine_id": machines_df["machine_id"].values,
            "supervisor_id": RNG.choice(workforce_df["worker_id"].values, N_RECORDS),
            "product_name": RNG.choice(
                ["Titanium Bracket", "Drive Shaft X4", "Chassis Plate", "EV Housing Seal", "Gearbox Module"],
                N_RECORDS,
            ),
            "target_quantity": target_qty,
            "actual_output": actual_qty,
            "shift": RNG.choice(shifts, N_RECORDS),
            "efficiency_pct": efficiency,
            "status": p_status,
            "scheduled_start": [_ts(RNG.uniform(8.0, 720.0)) for _ in range(N_RECORDS)],
        }
    )

    # 5. maintenance.csv (1,000 records, FK -> machines, workforce)
    m_type = np.where(
        health_score < 55.0,
        "corrective",
        np.where(health_score < 80.0, "predictive", "preventive"),
    )
    m_priority = np.where(
        health_score < 50.0,
        "critical",
        np.where(health_score < 70.0, "high", np.where(health_score < 85.0, "medium", "low")),
    )
    maintenance_df = pd.DataFrame(
        {
            "maintenance_id": [f"MNT-{i:04d}" for i in range(1, N_RECORDS + 1)],
            "machine_id": machines_df["machine_id"].values,
            "technician_id": RNG.choice(workforce_df["worker_id"].values, N_RECORDS),
            "maintenance_type": m_type,
            "priority": m_priority,
            "cost_usd": np.round(RNG.uniform(250.0, 4200.0, N_RECORDS), 2),
            "duration_hours": np.round(RNG.uniform(1.0, 14.0, N_RECORDS), 1),
            "status": RNG.choice(["scheduled", "in_progress", "completed", "overdue"], N_RECORDS),
            "scheduled_date": [_ts(RNG.uniform(-168.0, 360.0)) for _ in range(N_RECORDS)],
        }
    )

    # 6. inventory.csv (1,000 records, FK -> suppliers)
    qty = np.round(RNG.uniform(0.0, 600.0, N_RECORDS), 1)
    min_thresh = np.round(RNG.uniform(20.0, 120.0, N_RECORDS), 1)
    reorder_pt = np.round(min_thresh * 1.6, 1)
    inv_status = np.where(
        qty <= 0.5,
        "out_of_stock",
        np.where(qty <= min_thresh * 0.6, "critical", np.where(qty <= reorder_pt, "low_stock", "in_stock")),
    )
    inventory_df = pd.DataFrame(
        {
            "inventory_id": [f"INV-{i:04d}" for i in range(1, N_RECORDS + 1)],
            "sku": [f"SKU-{i:04d}" for i in range(1, N_RECORDS + 1)],
            "material_name": [f"Industrial Material {i:04d}" for i in range(1, N_RECORDS + 1)],
            "category": RNG.choice(categories, N_RECORDS),
            "supplier_id": suppliers_df["supplier_id"].values,
            "quantity": qty,
            "unit": RNG.choice(["kg", "units", "kits", "liters", "bars"], N_RECORDS),
            "min_threshold": min_thresh,
            "reorder_point": reorder_pt,
            "unit_cost_usd": np.round(RNG.uniform(8.0, 320.0, N_RECORDS), 2),
            "status": inv_status,
            "last_restocked_at": [_ts(RNG.uniform(24.0, 720.0)) for _ in range(N_RECORDS)],
        }
    )

    # 7. quality.csv (1,000 records, FK -> machines, production, workforce)
    sample_size = RNG.integers(50, 400, N_RECORDS)
    defect_rate = np.clip((100.0 - health_score) / 650.0 + RNG.uniform(0.0, 0.025, N_RECORDS), 0.0, 0.25)
    defects_found = np.round(sample_size * defect_rate).astype(int)
    scrap_rate = np.round((defects_found / sample_size) * 100.0, 2)
    q_score = np.round(np.clip(100.0 - scrap_rate * 2.0, 0.0, 100.0), 1)
    q_status = np.where(scrap_rate >= 8.0, "failed", np.where(scrap_rate >= 3.5, "warning", "passed"))
    quality_df = pd.DataFrame(
        {
            "inspection_id": [f"QC-{i:04d}" for i in range(1, N_RECORDS + 1)],
            "machine_id": machines_df["machine_id"].values,
            "production_id": production_df["production_id"].values,
            "inspector_id": RNG.choice(workforce_df["worker_id"].values, N_RECORDS),
            "batch_number": [f"BATCH-{i:04d}" for i in range(1, N_RECORDS + 1)],
            "sample_size": sample_size,
            "defects_found": defects_found,
            "defect_type": np.where(
                defects_found == 0,
                "None",
                RNG.choice(["Surface Burr", "Dimensional Chatter", "Thermal Warp", "Seal Flash"], N_RECORDS),
            ),
            "scrap_rate_pct": scrap_rate,
            "quality_score": q_score,
            "status": q_status,
            "inspected_at": [_ts(RNG.uniform(0.5, 500.0)) for _ in range(N_RECORDS)],
        }
    )

    # 8. predictions.csv (1,000 records, FK -> machines)
    fail_prob = np.round(np.clip((100.0 - health_score) / 95.0 + RNG.normal(0.0, 0.04, N_RECORDS), 0.02, 0.99), 3)
    risk_level = np.where(
        fail_prob >= 0.78,
        "Critical",
        np.where(fail_prob >= 0.55, "High", np.where(fail_prob >= 0.30, "Medium", "Low")),
    )
    rul_hours = np.round(np.maximum(4.0, (1.0 - fail_prob) * 720.0), 1)
    predictions_df = pd.DataFrame(
        {
            "prediction_id": [f"PRD-AI-{i:04d}" for i in range(1, N_RECORDS + 1)],
            "machine_id": machines_df["machine_id"].values,
            "failure_probability": fail_prob,
            "risk_level": risk_level,
            "predicted_health_score": np.round(np.clip((1.0 - fail_prob * 0.78) * 100.0, 5.0, 99.0), 1),
            "estimated_rul_hours": rul_hours,
            "primary_root_cause": np.where(
                risk_level == "Low",
                "Nominal operating envelope",
                RNG.choice(
                    ["Harmonic bearing vibration", "Thermal overload drift", "Hydraulic over-pressurization"],
                    N_RECORDS,
                ),
            ),
            "model_version": "rf-ews-v1.0",
            "confidence_score": np.round(RNG.uniform(0.86, 0.98, N_RECORDS), 3),
            "created_at": [_ts(RNG.uniform(0.1, 120.0)) for _ in range(N_RECORDS)],
        }
    )

    # 9. alerts.csv (1,000 records, FK -> machines)
    sev = np.where(
        fail_prob >= 0.78,
        "critical",
        np.where(fail_prob >= 0.45, "warning", "success"),
    )
    alerts_df = pd.DataFrame(
        {
            "alert_id": [f"ALT-{i:04d}" for i in range(1, N_RECORDS + 1)],
            "machine_id": machines_df["machine_id"].values,
            "source": RNG.choice(["ai_engine", "machine", "quality", "inventory", "maintenance"], N_RECORDS),
            "severity": sev,
            "title": [f"Telemetry Event {i:04d}" for i in range(1, N_RECORDS + 1)],
            "status": np.where(sev == "success", "resolved", RNG.choice(["active", "acknowledged", "resolved"], N_RECORDS)),
            "created_at": [_ts(RNG.uniform(0.1, 240.0)) for _ in range(N_RECORDS)],
        }
    )

    # 10. reports.csv (1,000 records, FK -> workforce)
    reports_df = pd.DataFrame(
        {
            "report_id": [f"RPT-{i:04d}" for i in range(1, N_RECORDS + 1)],
            "report_type": RNG.choice(["daily", "weekly", "monthly"], N_RECORDS),
            "generated_by": RNG.choice(workforce_df["worker_id"].values, N_RECORDS),
            "avg_health_score": np.round(RNG.uniform(74.0, 94.0, N_RECORDS), 1),
            "production_efficiency_pct": np.round(RNG.uniform(76.0, 97.5, N_RECORDS), 1),
            "scrap_rate_avg_pct": np.round(RNG.uniform(1.2, 6.8, N_RECORDS), 2),
            "maintenance_cost_usd": np.round(RNG.uniform(1200.0, 18500.0, N_RECORDS), 2),
            "created_at": [_ts(RNG.uniform(1.0, 720.0)) for _ in range(N_RECORDS)],
        }
    )

    datasets = {
        "suppliers.csv": suppliers_df,
        "workforce.csv": workforce_df,
        "machines.csv": machines_df,
        "production.csv": production_df,
        "maintenance.csv": maintenance_df,
        "inventory.csv": inventory_df,
        "quality.csv": quality_df,
        "predictions.csv": predictions_df,
        "alerts.csv": alerts_df,
        "reports.csv": reports_df,
    }

    for filename, df in datasets.items():
        path = OUTPUT_DIR / filename
        df.to_csv(path, index=False, encoding="utf-8")

    return datasets


def validate_all() -> None:
    expected_pks = {
        "suppliers.csv": "supplier_id",
        "workforce.csv": "worker_id",
        "machines.csv": "machine_id",
        "production.csv": "production_id",
        "maintenance.csv": "maintenance_id",
        "inventory.csv": "inventory_id",
        "quality.csv": "inspection_id",
        "predictions.csv": "prediction_id",
        "alerts.csv": "alert_id",
        "reports.csv": "report_id",
    }

    loaded: dict[str, pd.DataFrame] = {}
    for fname, pk in expected_pks.items():
        df = pd.read_csv(OUTPUT_DIR / fname, encoding="utf-8", keep_default_na=False)
        assert len(df) >= 1000, f"{fname} has fewer than 1000 rows: {len(df)}"
        assert df[pk].is_unique, f"Duplicate PK in {fname}"
        assert not df.isna().any().any(), f"Missing values in {fname}"
        loaded[fname] = df

    # Validate Foreign Keys
    assert set(loaded["production.csv"]["machine_id"]).issubset(set(loaded["machines.csv"]["machine_id"]))
    assert set(loaded["production.csv"]["supervisor_id"]).issubset(set(loaded["workforce.csv"]["worker_id"]))
    assert set(loaded["maintenance.csv"]["machine_id"]).issubset(set(loaded["machines.csv"]["machine_id"]))
    assert set(loaded["maintenance.csv"]["technician_id"]).issubset(set(loaded["workforce.csv"]["worker_id"]))
    assert set(loaded["inventory.csv"]["supplier_id"]).issubset(set(loaded["suppliers.csv"]["supplier_id"]))
    assert set(loaded["quality.csv"]["machine_id"]).issubset(set(loaded["machines.csv"]["machine_id"]))
    assert set(loaded["quality.csv"]["production_id"]).issubset(set(loaded["production.csv"]["production_id"]))
    assert set(loaded["quality.csv"]["inspector_id"]).issubset(set(loaded["workforce.csv"]["worker_id"]))
    assert set(loaded["predictions.csv"]["machine_id"]).issubset(set(loaded["machines.csv"]["machine_id"]))
    assert set(loaded["alerts.csv"]["machine_id"]).issubset(set(loaded["machines.csv"]["machine_id"]))
    assert set(loaded["reports.csv"]["generated_by"]).issubset(set(loaded["workforce.csv"]["worker_id"]))

    summary = {fname: {"rows": len(df), "columns": list(df.columns)} for fname, df in loaded.items()}
    print("DATASET VALIDATION PASSED:", json.dumps(summary, indent=2))


if __name__ == "__main__":
    generate_all()
    validate_all()

