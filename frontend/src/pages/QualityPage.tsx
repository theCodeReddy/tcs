import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Plus, ShieldAlert, ShieldCheck } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import type { Machine, QualityInspection, QualityStatus } from "@/types";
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
import { formatDateTime } from "@/lib/utils";

function qualityBadge(status: QualityStatus) {
  switch (status) {
    case "passed":
      return "success";
    case "warning":
      return "warning";
    case "failed":
      return "destructive";
  }
}

export function QualityPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [openCreate, setOpenCreate] = useState(false);

  const [formState, setFormState] = useState({
    inspection_code: "",
    machine_id: 1,
    batch_number: "",
    sample_size: 100,
    defects_found: 2,
    defect_type: "Surface Micro-Burr",
    notes: "",
  });

  const { data: inspections = [], isLoading } = useQuery<QualityInspection[]>({
    queryKey: ["quality-inspections", statusFilter],
    queryFn: async () => {
      const res = await api.get<QualityInspection[]>("/quality", {
        params: {
          status: statusFilter !== "all" ? statusFilter : undefined,
        },
      });
      return res.data;
    },
  });

  const { data: machines = [] } = useQuery<Machine[]>({
    queryKey: ["machines-minimal"],
    queryFn: async () => {
      const res = await api.get<Machine[]>("/machines");
      return res.data;
    },
  });

  const createInspection = useMutation({
    mutationFn: async () => {
      const res = await api.post<QualityInspection>("/quality", formState);
      return res.data;
    },
    onSuccess: () => {
      setOpenCreate(false);
      setFormState({
        inspection_code: "",
        machine_id: machines[0]?.id ?? 1,
        batch_number: "",
        sample_size: 100,
        defects_found: 2,
        defect_type: "Surface Micro-Burr",
        notes: "",
      });
      void queryClient.invalidateQueries({ queryKey: ["quality-inspections"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const summary = useMemo(() => {
    const count = inspections.length || 1;
    const avgScore =
      inspections.reduce((acc, q) => acc + q.quality_score, 0) / count;
    const avgScrap =
      inspections.reduce((acc, q) => acc + q.scrap_rate, 0) / count;
    const totalDefects = inspections.reduce((acc, q) => acc + q.defects_found, 0);
    const failedCount = inspections.filter((q) => q.status === "failed").length;
    const chartData = inspections.slice(0, 10).map((q) => ({
      batch: q.batch_number,
      quality_score: q.quality_score,
      scrap_rate: q.scrap_rate,
      defects: q.defects_found,
    }));
    return {
      avgScore: Number(avgScore.toFixed(1)),
      avgScrap: Number(avgScrap.toFixed(2)),
      totalDefects,
      failedCount,
      chartData,
    };
  }, [inspections]);

  const exportQualityCsv = () => {
    const header = [
      "Inspection Code",
      "Batch",
      "Machine",
      "Sample Size",
      "Defects",
      "Defect Type",
      "Scrap Rate (%)",
      "Quality Score",
      "Status",
    ].join(",");
    const rows = inspections.map((q) =>
      [
        q.inspection_code,
        q.batch_number,
        q.machine_code ?? "",
        q.sample_size,
        q.defects_found,
        `"${q.defect_type}"`,
        q.scrap_rate,
        q.quality_score,
        q.status,
      ].join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "quality-inspections-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createInspection.mutate();
  };

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Avg Quality Score</p>
              <p className="text-2xl font-bold mt-1 text-success">
                {summary.avgScore}%
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 text-success" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Average Scrap Rate</p>
            <p className="text-2xl font-bold mt-1 text-amber-500">
              {summary.avgScrap}%
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Total Defects Logged</p>
            <p className="text-2xl font-bold mt-1">{summary.totalDefects}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Failed Batches</p>
              <p className="text-2xl font-bold mt-1 text-destructive">
                {summary.failedCount}
              </p>
            </div>
            <ShieldAlert className="h-5 w-5 text-destructive" />
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Batch Quality Score & Scrap Rate (%)
            </CardTitle>
            <CardDescription>
              Quality yield vs scrap rate per inspected batch
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={summary.chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="batch" fontSize={11} />
                <YAxis fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    borderColor: "hsl(var(--border))",
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="quality_score"
                  name="Quality Score"
                  stroke="#22c55e"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="scrap_rate"
                  name="Scrap Rate %"
                  stroke="#ef4444"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Defects Found by Batch</CardTitle>
            <CardDescription>
              Defect count distribution across recent production runs
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="batch" fontSize={11} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    borderColor: "hsl(var(--border))",
                  }}
                />
                <Bar dataKey="defects" name="Defects" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <CardTitle className="text-base">Quality Inspection Log</CardTitle>
            <CardDescription>
              Automated scrap calculation and non-conformance alerts
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[145px]">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="passed">Passed</SelectItem>
                <SelectItem value="warning">Warning</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>

            <Button variant="outline" size="sm" onClick={exportQualityCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>

            <Dialog open={openCreate} onOpenChange={setOpenCreate}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  Log Inspection
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Record Batch Quality Inspection</DialogTitle>
                  <DialogDescription>
                    Scrap rate and quality score are computed automatically.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Inspection Code</Label>
                      <Input
                        value={formState.inspection_code}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            inspection_code: e.target.value,
                          })
                        }
                        placeholder="QC-8899"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Batch Number</Label>
                      <Input
                        value={formState.batch_number}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            batch_number: e.target.value,
                          })
                        }
                        placeholder="BATCH-C402"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Machine</Label>
                    <Select
                      value={String(formState.machine_id)}
                      onValueChange={(v) =>
                        setFormState({ ...formState, machine_id: Number(v) })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {machines.map((m) => (
                          <SelectItem key={m.id} value={String(m.id)}>
                            {m.machine_code} — {m.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Sample Size</Label>
                      <Input
                        type="number"
                        min={1}
                        value={formState.sample_size}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            sample_size: Number(e.target.value),
                          })
                        }
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Defects Found</Label>
                      <Input
                        type="number"
                        min={0}
                        value={formState.defects_found}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            defects_found: Number(e.target.value),
                          })
                        }
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Defect Category</Label>
                    <Input
                      value={formState.defect_type}
                      onChange={(e) =>
                        setFormState({ ...formState, defect_type: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Inspector Notes</Label>
                    <Input
                      value={formState.notes}
                      onChange={(e) =>
                        setFormState({ ...formState, notes: e.target.value })
                      }
                      placeholder="Observations and root cause notes..."
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={createInspection.isPending}
                  >
                    {createInspection.isPending ? "Saving..." : "Submit Inspection"}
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
                  <TableHead>Batch / Machine</TableHead>
                  <TableHead>Sample / Defects</TableHead>
                  <TableHead>Defect Type</TableHead>
                  <TableHead>Scrap Rate</TableHead>
                  <TableHead>Quality Score</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Inspected</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inspections.map((q) => (
                  <TableRow key={q.id}>
                    <TableCell className="font-mono font-semibold">
                      {q.inspection_code}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-sm">{q.batch_number}</p>
                      <p className="text-xs text-muted-foreground font-mono">
                        {q.machine_code}
                      </p>
                    </TableCell>
                    <TableCell className="font-mono">
                      {q.defects_found} / {q.sample_size}
                    </TableCell>
                    <TableCell>{q.defect_type}</TableCell>
                    <TableCell className="font-mono">{q.scrap_rate}%</TableCell>
                    <TableCell className="font-mono font-semibold">
                      {q.quality_score}%
                    </TableCell>
                    <TableCell>
                      <Badge variant={qualityBadge(q.status)} className="capitalize">
                        {q.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {formatDateTime(q.inspected_at)}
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

