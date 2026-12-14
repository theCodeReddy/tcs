export type UserRole = "Admin" | "Manager" | "Engineer" | "Supervisor";
export type ShiftType = "Morning" | "Afternoon" | "Night";
export type ThemeMode = "light" | "dark";

export interface User {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: UserRole;
  department: string;
  shift: ShiftType;
  is_active: boolean;
  notification_email: boolean;
  notification_critical_only: boolean;
  theme_preference: ThemeMode;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  expires_in_minutes: number;
  user: User;
}

export type MachineStatus =
  | "operational"
  | "warning"
  | "critical"
  | "maintenance"
  | "offline";

export interface Machine {
  id: number;
  machine_code: string;
  name: string;
  line: string;
  machine_type: string;
  location: string;
  temperature: number;
  pressure: number;
  vibration: number;
  runtime_hours: number;
  downtime_hours: number;
  status: MachineStatus;
  health_score: number;
  rated_temp_max: number;
  rated_pressure_max: number;
  rated_vibration_max: number;
  last_telemetry_at: string;
  created_at: string;
}

export type ProductionStatus =
  | "scheduled"
  | "in_progress"
  | "completed"
  | "delayed"
  | "halted";

export interface ProductionOrder {
  id: number;
  order_code: string;
  machine_id: number;
  machine_code?: string;
  machine_name?: string;
  product_name: string;
  target_quantity: number;
  actual_output: number;
  shift: ShiftType;
  efficiency: number;
  status: ProductionStatus;
  supervisor_id?: number | null;
  scheduled_start: string;
  scheduled_end: string;
  created_at: string;
}

export type MaintenanceType = "preventive" | "corrective" | "predictive";
export type MaintenanceStatus =
  | "scheduled"
  | "in_progress"
  | "completed"
  | "overdue";
export type PriorityLevel = "low" | "medium" | "high" | "critical";

export interface MaintenanceRecord {
  id: number;
  ticket_code: string;
  machine_id: number;
  machine_code?: string;
  machine_name?: string;
  maintenance_type: MaintenanceType;
  title: string;
  description: string;
  technician_name: string;
  assigned_to_id?: number | null;
  scheduled_date: string;
  completed_date?: string | null;
  cost: number;
  status: MaintenanceStatus;
  priority: PriorityLevel;
  created_at: string;
}

export type InventoryStatus =
  | "in_stock"
  | "low_stock"
  | "critical"
  | "out_of_stock";

export interface InventoryItem {
  id: number;
  sku: string;
  material_name: string;
  category: string;
  quantity: number;
  unit: string;
  min_threshold: number;
  reorder_point: number;
  unit_cost: number;
  supplier_name: string;
  supplier_contact: string;
  lead_time_days: number;
  status: InventoryStatus;
  last_restocked_at: string;
  created_at: string;
}

export type QualityStatus = "passed" | "warning" | "failed";

export interface QualityInspection {
  id: number;
  inspection_code: string;
  machine_id: number;
  machine_code?: string;
  machine_name?: string;
  production_id?: number | null;
  inspector_id?: number | null;
  batch_number: string;
  sample_size: number;
  defects_found: number;
  defect_type: string;
  scrap_rate: number;
  quality_score: number;
  status: QualityStatus;
  notes: string;
  inspected_at: string;
}

export type AlertSeverity = "critical" | "warning" | "success" | "info";
export type AlertStatus = "active" | "acknowledged" | "resolved";
export type AlertSource =
  | "machine"
  | "inventory"
  | "quality"
  | "ai_engine"
  | "maintenance"
  | "system";

export interface AlertItem {
  id: number;
  alert_code: string;
  machine_id?: number | null;
  machine_code?: string | null;
  source: AlertSource;
  severity: AlertSeverity;
  title: string;
  message: string;
  status: AlertStatus;
  acknowledged_by?: number | null;
  created_at: string;
  resolved_at?: string | null;
}

export type RiskLevel = "Low" | "Medium" | "High" | "Critical";

export interface ContributingFactor {
  factor: string;
  impact: number;
  value: string;
}

export interface Prediction {
  id: number;
  machine_id: number;
  machine_code?: string;
  machine_name?: string;
  failure_probability: number;
  risk_level: RiskLevel;
  predicted_health_score: number;
  estimated_rul_hours: number;
  root_cause: string;
  contributing_factors: ContributingFactor[];
  recommendation: string;
  model_version: string;
  confidence_score: number;
  created_at: string;
}

export type ReportType = "daily" | "weekly" | "monthly";

export interface ReportRecord {
  id: number;
  report_code: string;
  title: string;
  report_type: ReportType;
  generated_by_id?: number | null;
  summary: Record<string, string | number>;
  period_start: string;
  period_end: string;
  created_at: string;
}

export interface SystemSettingItem {
  id: number;
  key: string;
  value: string;
  category: string;
  description?: string | null;
  updated_at: string;
}

export interface DashboardSummary {
  kpis: {
    total_machines: number;
    operational_machines: number;
    at_risk_machines: number;
    avg_health_score: number;
    production_efficiency: number;
    total_units_produced: number;
    total_target_units: number;
    active_alerts: number;
    critical_alerts: number;
    avg_quality_score: number;
    avg_scrap_rate: number;
    low_stock_items: number;
    upcoming_maintenance: number;
    workforce_active: number;
  };
  production_by_shift: Array<{
    shift: string;
    target: number;
    actual: number;
    efficiency: number;
  }>;
  machine_health_distribution: Array<{
    status: string;
    count: number;
  }>;
  risk_breakdown: Array<{
    risk_level: string;
    count: number;
  }>;
  recent_alerts: AlertItem[];
  high_risk_predictions: Prediction[];
  machine_telemetry_snapshot: Machine[];
}

