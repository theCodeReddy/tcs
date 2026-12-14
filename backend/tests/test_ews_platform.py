from datetime import datetime, timezone
import time

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import inspect, text

from app.core.database import SessionLocal, engine
from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, identifier: str, password: str) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/login", json={"identifier": identifier, "password": password}
    )
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_database_schema_and_foreign_keys(client: TestClient) -> None:
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    required = {
        "users",
        "machines",
        "production",
        "maintenance",
        "inventory",
        "quality",
        "alerts",
        "predictions",
        "reports",
        "system_settings",
    }
    assert required.issubset(tables)

    db = SessionLocal()
    try:
        assert db.execute(text("PRAGMA foreign_keys")).scalar() == 1
    finally:
        db.close()


def test_auth_security_and_rbac(client: TestClient) -> None:
    # Unauthenticated access blocked
    for route in [
        "/api/v1/dashboard/summary",
        "/api/v1/machines",
        "/api/v1/production",
        "/api/v1/maintenance",
        "/api/v1/inventory",
        "/api/v1/quality",
        "/api/v1/predictions",
        "/api/v1/alerts",
        "/api/v1/reports",
        "/api/v1/settings",
    ]:
        assert client.get(route).status_code == 401

    # Invalid JWT rejected
    assert (
        client.get(
            "/api/v1/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"}
        ).status_code
        == 401
    )

    # SQL injection login attempt safely rejected
    sqli = client.post(
        "/api/v1/auth/login",
        json={"identifier": "admin' OR '1'='1", "password": "wrong"},
    )
    assert sqli.status_code == 401

    # Role checks across all 4 roles
    admin_h = _login(client, "admin@factory-ews.io", "Admin@123")
    manager_h = _login(client, "manager@factory-ews.io", "Manager@123")
    engineer_h = _login(client, "engineer@factory-ews.io", "Engineer@123")
    supervisor_h = _login(client, "supervisor@factory-ews.io", "Supervisor@123")

    assert client.get("/api/v1/auth/users", headers=admin_h).status_code == 200
    assert client.get("/api/v1/auth/users", headers=manager_h).status_code == 200
    assert client.get("/api/v1/auth/users", headers=engineer_h).status_code == 403
    assert client.get("/api/v1/auth/users", headers=supervisor_h).status_code == 403

    # Settings mutation restricted to Admin/Manager
    assert (
        client.put(
            "/api/v1/settings",
            headers=engineer_h,
            json={"settings": {"plant_name": "Unauthorized"}},
        ).status_code
        == 403
    )

    # Logout revocation check
    temp_h = _login(client, "engineer", "Engineer@123")
    assert client.post("/api/v1/auth/logout", headers=temp_h).status_code == 200
    assert client.get("/api/v1/auth/me", headers=temp_h).status_code == 401


def test_dashboard_and_performance(client: TestClient) -> None:
    headers = _login(client, "admin", "Admin@123")
    start = time.perf_counter()
    res = client.get("/api/v1/dashboard/summary", headers=headers)
    elapsed_ms = (time.perf_counter() - start) * 1000
    assert res.status_code == 200
    assert elapsed_ms < 1000, f"Dashboard summary slow: {elapsed_ms:.1f}ms"
    data = res.json()
    assert data["kpis"]["total_machines"] >= 10
    assert len(data["production_by_shift"]) == 3


def test_full_module_crud_and_ai_pipeline(client: TestClient) -> None:
    admin_h = _login(client, "admin", "Admin@123")
    eng_h = _login(client, "engineer", "Engineer@123")

    # 1. Machine CRUD + telemetry pulse
    m_res = client.post(
        "/api/v1/machines",
        headers=admin_h,
        json={
            "machine_code": "PYTEST-01",
            "name": "Pytest CNC Cell",
            "line": "Line A - Machining",
            "machine_type": "CNC",
            "temperature": 66.0,
            "pressure": 115.0,
            "vibration": 1.6,
        },
    )
    assert m_res.status_code == 201
    mid = m_res.json()["id"]
    assert client.post("/api/v1/machines/simulate-telemetry", headers=eng_h).status_code == 200

    # 2. Production order CRUD
    p_res = client.post(
        "/api/v1/production",
        headers=admin_h,
        json={
            "order_code": "PO-PYTEST-1",
            "machine_id": mid,
            "product_name": "Pytest Coupling",
            "target_quantity": 100,
            "actual_output": 60,
            "shift": "Morning",
        },
    )
    assert p_res.status_code == 201
    pid = p_res.json()["id"]

    # 3. Maintenance CRUD
    mnt_res = client.post(
        "/api/v1/maintenance",
        headers=eng_h,
        json={
            "ticket_code": "MNT-PYTEST-1",
            "machine_id": mid,
            "maintenance_type": "predictive",
            "title": "Pytest Spindle Check",
            "technician_name": "Jordan Hayes",
            "scheduled_date": datetime.now(timezone.utc).isoformat(),
            "cost": 400.0,
            "priority": "medium",
        },
    )
    assert mnt_res.status_code == 201
    mnt_id = mnt_res.json()["id"]

    # 4. Inventory CRUD
    inv_res = client.post(
        "/api/v1/inventory",
        headers=admin_h,
        json={
            "sku": "SKU-PYTEST-1",
            "material_name": "Pytest Steel",
            "category": "Raw Metals",
            "quantity": 150,
            "unit": "kg",
            "min_threshold": 30,
            "reorder_point": 60,
            "unit_cost": 18.0,
            "supplier_name": "Pytest Metals",
        },
    )
    assert inv_res.status_code == 201
    inv_id = inv_res.json()["id"]

    # 5. Quality Inspection CRUD
    q_res = client.post(
        "/api/v1/quality",
        headers=eng_h,
        json={
            "inspection_code": "QC-PYTEST-1",
            "machine_id": mid,
            "batch_number": "BATCH-PY-1",
            "sample_size": 100,
            "defects_found": 2,
            "defect_type": "Minor Burr",
        },
    )
    assert q_res.status_code == 201
    qid = q_res.json()["id"]

    # 6. AI Engine validation
    metrics = client.get("/api/v1/predictions/model-metrics", headers=eng_h).json()
    assert metrics["accuracy"] >= 0.85
    fleet = client.post("/api/v1/predictions/run-fleet", headers=eng_h)
    assert fleet.status_code == 200

    # 7. Alert lifecycle
    al_res = client.post(
        "/api/v1/alerts",
        headers=eng_h,
        json={
            "machine_id": mid,
            "source": "system",
            "severity": "warning",
            "title": "Pytest Alert",
            "message": "Pytest diagnostic alert",
        },
    )
    assert al_res.status_code == 201
    al_id = al_res.json()["id"]
    assert (
        client.put(
            f"/api/v1/alerts/{al_id}/status",
            headers=admin_h,
            json={"status": "resolved"},
        ).status_code
        == 200
    )

    # 8. Report generation & exports
    rep_res = client.post(
        "/api/v1/reports",
        headers=admin_h,
        json={"title": "Pytest Verification Report", "report_type": "weekly"},
    )
    assert rep_res.status_code == 201
    rid = rep_res.json()["id"]
    assert client.get(f"/api/v1/reports/{rid}/export/csv", headers=admin_h).status_code == 200
    pdf = client.get(f"/api/v1/reports/{rid}/export/pdf", headers=admin_h)
    assert pdf.status_code == 200 and pdf.content[:4] == b"%PDF"

    # Cleanup test records
    assert client.delete(f"/api/v1/alerts/{al_id}", headers=admin_h).status_code == 204
    assert client.delete(f"/api/v1/quality/{qid}", headers=admin_h).status_code == 204
    assert client.delete(f"/api/v1/inventory/{inv_id}", headers=admin_h).status_code == 204
    assert client.delete(f"/api/v1/maintenance/{mnt_id}", headers=admin_h).status_code == 204
    assert client.delete(f"/api/v1/production/{pid}", headers=admin_h).status_code == 204
    assert client.delete(f"/api/v1/machines/{mid}", headers=admin_h).status_code == 204

