import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FileDown,
  FileSpreadsheet,
  FileText,
  Plus,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import type { ReportRecord, ReportType } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateTime } from "@/lib/utils";

interface AnalyticsResponse {
  snapshot: Record<string, number>;
  machine_analytics: Array<{
    machine_code: string;
    health_score: number;
    downtime_hours: number;
    failure_risk: number;
  }>;
  maintenance_costs: Array<{
    type: string;
    cost: number;
  }>;
}

export function ReportsPage() {
  const queryClient = useQueryClient();
  const [cadenceFilter, setCadenceFilter] = useState<string>("all");
  const [openCreate, setOpenCreate] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [formState, setFormState] = useState({
    title: "Plant Executive Performance Snapshot",
    report_type: "daily" as ReportType,
  });

  const { data: reports = [], isLoading } = useQuery<ReportRecord[]>({
    queryKey: ["reports", cadenceFilter],
    queryFn: async () => {
      const res = await api.get<ReportRecord[]>("/reports", {
        params: {
          report_type: cadenceFilter !== "all" ? cadenceFilter : undefined,
        },
      });
      return res.data;
    },
  });

  const { data: analytics } = useQuery<AnalyticsResponse>({
    queryKey: ["reports-analytics"],
    queryFn: async () => {
      const res = await api.get<AnalyticsResponse>("/reports/analytics");
      return res.data;
    },
  });

  const createReport = useMutation({
    mutationFn: async () => {
      const res = await api.post<ReportRecord>("/reports", formState);
      return res.data;
    },
    onSuccess: () => {
      setOpenCreate(false);
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
    },
  });

  const downloadExport = async (
    report: ReportRecord,
    format: "pdf" | "csv"
  ) => {
    const key = `${report.id}-${format}`;
    setDownloadingId(key);
    try {
      const res = await api.get(`/reports/${report.id}/export/${format}`, {
        responseType: "blob",
      });
      const blob = new Blob([res.data], {
        type: format === "pdf" ? "application/pdf" : "text/csv",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${report.report_code}.${format}`;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createReport.mutate();
  };

  return (
    <div className="space-y-6">
      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Asset Health vs AI Failure Risk (%)
            </CardTitle>
            <CardDescription>
              Comparative operational readiness and predictive risk across fleet
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.machine_analytics ?? []}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="machine_code" fontSize={11} />
                <YAxis fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    borderColor: "hsl(var(--border))",
                  }}
                />
                <Legend />
                <Bar dataKey="health_score" name="Health %" fill="#22c55e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="failure_risk" name="Failure Risk %" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Maintenance Spend by Strategy ($)
            </CardTitle>
            <CardDescription>
              Preventive vs predictive vs corrective cost allocation
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.maintenance_costs ?? []}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="type" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    borderColor: "hsl(var(--border))",
                  }}
                />
                <Bar dataKey="cost" name="Total Cost ($)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Reports Archive & Generator */}
      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-primary" />
              Operational & Predictive Reports
            </CardTitle>
            <CardDescription>
              Daily, weekly, and monthly executive snapshots with PDF and CSV export
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Tabs value={cadenceFilter} onValueChange={setCadenceFilter}>
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="daily">Daily</TabsTrigger>
                <TabsTrigger value="weekly">Weekly</TabsTrigger>
                <TabsTrigger value="monthly">Monthly</TabsTrigger>
              </TabsList>
            </Tabs>

            <Dialog open={openCreate} onOpenChange={setOpenCreate}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  Generate Report
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Generate Analytics Report</DialogTitle>
                  <DialogDescription>
                    Compile current telemetry, production, quality, and AI metrics.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Report Title</Label>
                    <Input
                      value={formState.title}
                      onChange={(e) =>
                        setFormState({ ...formState, title: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Cadence</Label>
                    <Select
                      value={formState.report_type}
                      onValueChange={(v) =>
                        setFormState({
                          ...formState,
                          report_type: v as ReportType,
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="daily">Daily</SelectItem>
                        <SelectItem value="weekly">Weekly</SelectItem>
                        <SelectItem value="monthly">Monthly</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={createReport.isPending}
                  >
                    {createReport.isPending ? "Generating..." : "Compile Report"}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <div className="h-44 rounded-lg bg-muted/40 animate-pulse" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Cadence</TableHead>
                  <TableHead>Key Metrics</TableHead>
                  <TableHead>Generated</TableHead>
                  <TableHead className="text-right">Exports</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports.map((rep) => (
                  <TableRow key={rep.id}>
                    <TableCell className="font-mono font-semibold">
                      {rep.report_code}
                    </TableCell>
                    <TableCell className="font-medium">{rep.title}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {rep.report_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      Health: {rep.summary.avg_health_score ?? "—"}% • Eff:{" "}
                      {rep.summary.production_efficiency ?? "—"}%
                    </TableCell>
                    <TableCell className="text-xs">
                      {formatDateTime(rep.created_at)}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={downloadingId === `${rep.id}-csv`}
                        onClick={() => downloadExport(rep, "csv")}
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        CSV
                      </Button>
                      <Button
                        size="sm"
                        disabled={downloadingId === `${rep.id}-pdf`}
                        onClick={() => downloadExport(rep, "pdf")}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        PDF
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

