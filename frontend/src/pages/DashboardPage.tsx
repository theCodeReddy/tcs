import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  Boxes,
  CheckCircle2,
  Cpu,
  Factory,
  FileSpreadsheet,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import type { DashboardSummary } from "@/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { formatDateTime } from "@/lib/utils";

const STATUS_COLORS: Record<string, string> = {
  operational: "#22C55E",
  warning: "#F59E0B",
  critical: "#EF4444",
  maintenance: "#3B82F6",
  offline: "#64748B",
};

const RISK_COLORS: Record<string, string> = {
  Low: "#22C55E",
  Medium: "#F59E0B",
  High: "#F97316",
  Critical: "#EF4444",
};

const TOOLTIP_STYLE = {
  backgroundColor: "#0E1729",
  borderColor: "rgba(255,255,255,0.12)",
  borderRadius: "12px",
  color: "#FFFFFF",
  fontSize: "13px",
};

export function DashboardPage() {
  const navigate = useNavigate();

  const { data, isLoading, isError, refetch } = useQuery<DashboardSummary>({
    queryKey: ["dashboard-summary"],
    queryFn: async () => {
      const res = await api.get<DashboardSummary>("/dashboard/summary");
      return res.data;
    },
    refetchInterval: 15000,
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="h-32 rounded-[16px] border border-white/[0.08] bg-card/60 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card>
        <CardContent className="py-12 text-center space-y-4">
          <p className="text-[15px] text-destructive font-medium">
            Unable to load plant telemetry summary.
          </p>
          <Button onClick={() => refetch()} variant="outline" size="sm">
            Retry Connection
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { kpis } = data;

  const kpiCards = [
    {
      label: "Fleet Health Score",
      value: `${kpis.avg_health_score}%`,
      sub: `${kpis.operational_machines}/${kpis.total_machines} machines nominal`,
      icon: Activity,
      tone:
        kpis.avg_health_score >= 80
          ? "text-[#22C55E] bg-[#22C55E]/15"
          : kpis.avg_health_score >= 60
          ? "text-[#F59E0B] bg-[#F59E0B]/15"
          : "text-[#EF4444] bg-[#EF4444]/15",
    },
    {
      label: "Production Efficiency",
      value: `${kpis.production_efficiency}%`,
      sub: `${kpis.total_units_produced.toLocaleString()} / ${kpis.total_target_units.toLocaleString()} units`,
      icon: Factory,
      tone: "text-[#60A5FA] bg-[#2563EB]/15",
    },
    {
      label: "Active Disruption Alerts",
      value: String(kpis.active_alerts),
      sub: `${kpis.critical_alerts} critical requiring action`,
      icon: AlertTriangle,
      tone:
        kpis.critical_alerts > 0
          ? "text-[#EF4444] bg-[#EF4444]/15"
          : "text-[#22C55E] bg-[#22C55E]/15",
    },
    {
      label: "Quality Yield Score",
      value: `${kpis.avg_quality_score}%`,
      sub: `Avg scrap rate: ${kpis.avg_scrap_rate}%`,
      icon: ShieldCheck,
      tone: "text-[#22C55E] bg-[#22C55E]/15",
    },
    {
      label: "At-Risk Assets",
      value: String(kpis.at_risk_machines),
      sub: "Warning or Critical state",
      icon: Cpu,
      tone:
        kpis.at_risk_machines > 0
          ? "text-[#F59E0B] bg-[#F59E0B]/15"
          : "text-[#22C55E] bg-[#22C55E]/15",
    },
    {
      label: "Pending Maintenance",
      value: String(kpis.upcoming_maintenance),
      sub: "Scheduled, active, or overdue",
      icon: Wrench,
      tone: "text-[#38BDF8] bg-[#38BDF8]/15",
    },
    {
      label: "Material Shortages",
      value: String(kpis.low_stock_items),
      sub: "Low or out-of-stock SKUs",
      icon: Boxes,
      tone:
        kpis.low_stock_items > 0
          ? "text-[#F59E0B] bg-[#F59E0B]/15"
          : "text-[#22C55E] bg-[#22C55E]/15",
    },
    {
      label: "Active Workforce",
      value: String(kpis.workforce_active),
      sub: "Engineers & shift supervisors",
      icon: Users,
      tone: "text-[#60A5FA] bg-[#2563EB]/15",
    },
  ];

  const gaugeData = [
    {
      name: "Fleet Health",
      value: kpis.avg_health_score,
      fill: kpis.avg_health_score >= 80 ? "#22C55E" : "#F59E0B",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="page-title">Plant Operations Command</h2>
          <p className="text-[15px] text-muted-foreground mt-1">
            Real-time manufacturing telemetry, predictive risk intelligence, and early warning controls.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button size="sm" onClick={() => navigate("/ai-predictions")}>
            <BrainCircuit className="h-[18px] w-[18px]" />
            Run AI Risk Scan
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate("/machines")}
          >
            <Cpu className="h-[18px] w-[18px]" />
            Inspect Machines
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate("/maintenance")}
          >
            <Wrench className="h-[18px] w-[18px]" />
            Schedule Service
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate("/reports")}
          >
            <FileSpreadsheet className="h-[18px] w-[18px]" />
            Export Reports
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {kpiCards.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.03 }}
            >
              <Card>
                <CardContent className="p-6 flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="label-text">{kpi.label}</p>
                    <p className="text-[28px] font-bold tracking-tight leading-none">
                      {kpi.value}
                    </p>
                    <p className="text-[13px] text-muted-foreground pt-0.5">
                      {kpi.sub}
                    </p>
                  </div>
                  <div className={`p-3 rounded-[12px] ${kpi.tone}`}>
                    <Icon className="h-[22px] w-[22px]" />
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Production Output vs Target by Shift</CardTitle>
            <CardDescription>
              Real-time shift throughput and target attainment across active lines
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.production_by_shift}>
                <defs>
                  <linearGradient id="actualBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3B82F6" stopOpacity={1} />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity={0.7} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="shift" stroke="#94A3B8" fontSize={12} />
                <YAxis stroke="#94A3B8" fontSize={12} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend />
                <Bar
                  dataKey="target"
                  name="Target Units"
                  fill="#475569"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="actual"
                  name="Actual Output"
                  fill="url(#actualBarGrad)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Fleet Health Gauge & Status</CardTitle>
            <CardDescription>
              Overall operational readiness index ({kpis.avg_health_score}%)
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72 grid grid-cols-1 gap-2">
            <div className="h-36">
              <ResponsiveContainer width="100%" height="100%">
                <RadialBarChart
                  innerRadius="68%"
                  outerRadius="100%"
                  data={gaugeData}
                  startAngle={180}
                  endAngle={0}
                >
                  <RadialBar
                    background={{ fill: "rgba(255,255,255,0.06)" }}
                    dataKey="value"
                    cornerRadius={8}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                </RadialBarChart>
              </ResponsiveContainer>
            </div>
            <div className="h-32">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.machine_health_distribution}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    innerRadius={28}
                    outerRadius={46}
                    paddingAngle={4}
                  >
                    {data.machine_health_distribution.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={STATUS_COLORS[entry.status] || "#3B82F6"}
                      />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: AI Predictions + Machine Health Watch + Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>AI Risk Predictions</CardTitle>
              <CardDescription>Top assets by failure probability</CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/ai-predictions")}
            >
              View All
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.high_risk_predictions.map((pred) => (
              <div
                key={pred.id}
                className="rounded-[12px] border border-white/[0.08] p-3.5 space-y-2 bg-secondary/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold truncate">
                    {pred.machine_code} — {pred.machine_name}
                  </span>
                  <Badge
                    variant={
                      pred.risk_level === "Critical"
                        ? "destructive"
                        : pred.risk_level === "High" || pred.risk_level === "Medium"
                        ? "warning"
                        : "success"
                    }
                  >
                    {pred.risk_level} ({Math.round(pred.failure_probability * 100)}%)
                  </Badge>
                </div>
                <p className="text-[13px] text-muted-foreground line-clamp-2">
                  {pred.recommendation}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Machine Health Watch</CardTitle>
              <CardDescription>Live sensor & health telemetry</CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/machines")}
            >
              Monitor
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.machine_telemetry_snapshot.map((m) => (
              <div key={m.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-semibold">
                    {m.machine_code}{" "}
                    <span className="text-muted-foreground font-normal">
                      ({m.temperature.toFixed(1)}°C • {m.vibration.toFixed(2)} mm/s)
                    </span>
                  </span>
                  <span className="font-mono font-semibold">
                    {m.health_score.toFixed(1)}%
                  </span>
                </div>
                <Progress
                  value={m.health_score}
                  indicatorClassName={
                    m.health_score >= 80
                      ? "bg-[#22C55E]"
                      : m.health_score >= 60
                      ? "bg-[#F59E0B]"
                      : "bg-[#EF4444]"
                  }
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Early Warning Alerts</CardTitle>
              <CardDescription>Latest plant disruption signals</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate("/alerts")}>
              Alerts
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recent_alerts.map((alert) => (
              <div
                key={alert.id}
                className="flex items-start gap-3 rounded-[12px] border border-white/[0.08] bg-secondary/40 p-3.5"
              >
                {alert.severity === "success" ? (
                  <CheckCircle2 className="h-[18px] w-[18px] text-[#22C55E] shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle
                    className={`h-[18px] w-[18px] shrink-0 mt-0.5 ${
                      alert.severity === "critical"
                        ? "text-[#EF4444]"
                        : "text-[#F59E0B]"
                    }`}
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-semibold truncate">{alert.title}</p>
                    <Badge variant="outline" className="text-[11px] shrink-0">
                      {alert.status}
                    </Badge>
                  </div>
                  <p className="text-[12px] text-muted-foreground line-clamp-2">
                    {alert.message}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {formatDateTime(alert.created_at)}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Shift Efficiency Area Chart + AI Risk Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Shift Efficiency Curve (%)</CardTitle>
            <CardDescription>
              Smooth efficiency trajectory across Morning, Afternoon, and Night shifts
            </CardDescription>
          </CardHeader>
          <CardContent className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.production_by_shift}>
                <defs>
                  <linearGradient id="effAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="shift" stroke="#94A3B8" fontSize={12} />
                <YAxis domain={[0, 110]} stroke="#94A3B8" fontSize={12} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Area
                  type="monotone"
                  dataKey="efficiency"
                  name="Efficiency %"
                  stroke="#38BDF8"
                  strokeWidth={2.5}
                  fill="url(#effAreaGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Fleet AI Failure Risk Classification</CardTitle>
            <CardDescription>
              Distribution of monitored machines across predictive risk tiers
            </CardDescription>
          </CardHeader>
          <CardContent className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.risk_breakdown} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis type="number" allowDecimals={false} stroke="#94A3B8" fontSize={12} />
                <YAxis dataKey="risk_level" type="category" stroke="#94A3B8" fontSize={12} width={75} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="count" name="Machines" radius={[0, 6, 6, 0]}>
                  {data.risk_breakdown.map((entry) => (
                    <Cell
                      key={entry.risk_level}
                      fill={RISK_COLORS[entry.risk_level] || "#3B82F6"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
