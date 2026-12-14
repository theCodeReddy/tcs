import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ArrowUpDown,
  Gauge,
  LayoutGrid,
  List,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Thermometer,
  Waves,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import type { Machine, MachineStatus } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Progress } from "@/components/ui/progress";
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

function statusVariant(status: MachineStatus) {
  switch (status) {
    case "operational":
      return "success";
    case "warning":
      return "warning";
    case "critical":
      return "destructive";
    case "maintenance":
      return "default";
    default:
      return "secondary";
  }
}

function healthColor(score: number) {
  if (score >= 80) return "bg-success";
  if (score >= 55) return "bg-amber-500";
  return "bg-destructive";
}

export function MachinesPage() {
  const { hasRole } = useAuth();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [lineFilter, setLineFilter] = useState("all");
  const [sortBy, setSortBy] = useState("health_score");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [liveEnabled, setLiveEnabled] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  const [formState, setFormState] = useState({
    machine_code: "",
    name: "",
    line: "Line A - Machining",
    machine_type: "CNC Milling",
    location: "Bay A3",
    temperature: 62,
    pressure: 112,
    vibration: 1.4,
  });

  const { data: machines = [], isLoading } = useQuery<Machine[]>({
    queryKey: ["machines", search, statusFilter, lineFilter, sortBy, sortOrder],
    queryFn: async () => {
      const res = await api.get<Machine[]>("/machines", {
        params: {
          search: search || undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
          line: lineFilter !== "all" ? lineFilter : undefined,
          sort_by: sortBy,
          sort_order: sortOrder,
        },
      });
      return res.data;
    },
    refetchInterval: liveEnabled ? 10000 : false,
  });

  const simulateMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<Machine[]>("/machines/simulate-telemetry");
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["machines"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<Machine>("/machines", formState);
      return res.data;
    },
    onSuccess: () => {
      setCreateOpen(false);
      setFormState({
        machine_code: "",
        name: "",
        line: "Line A - Machining",
        machine_type: "CNC Milling",
        location: "Bay A3",
        temperature: 62,
        pressure: 112,
        vibration: 1.4,
      });
      void queryClient.invalidateQueries({ queryKey: ["machines"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const lines = useMemo(() => {
    const set = new Set(machines.map((m) => m.line));
    return Array.from(set);
  }, [machines]);

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortOrder("asc");
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="space-y-6">
      {/* Controls Header */}
      <Card>
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, name, type..."
                className="pl-9"
              />
            </div>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[155px]">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="operational">Operational</SelectItem>
                <SelectItem value="warning">Warning</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="maintenance">Maintenance</SelectItem>
                <SelectItem value="offline">Offline</SelectItem>
              </SelectContent>
            </Select>

            <Select value={lineFilter} onValueChange={setLineFilter}>
              <SelectTrigger className="w-[185px]">
                <SelectValue placeholder="All Lines" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Production Lines</SelectItem>
                {lines.map((l) => (
                  <SelectItem key={l} value={l}>
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={liveEnabled ? "default" : "outline"}
              size="sm"
              onClick={() => setLiveEnabled((v) => !v)}
            >
              <Radio className={`h-4 w-4 ${liveEnabled ? "animate-pulse" : ""}`} />
              {liveEnabled ? "Live Poll: ON" : "Live Poll: OFF"}
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => simulateMutation.mutate()}
              disabled={simulateMutation.isPending}
            >
              <RefreshCw
                className={`h-4 w-4 ${simulateMutation.isPending ? "animate-spin" : ""}`}
              />
              Pulse Telemetry
            </Button>

            <div className="inline-flex rounded-md border p-0.5">
              <Button
                variant={viewMode === "table" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2"
                onClick={() => setViewMode("table")}
                aria-label="Table view"
              >
                <List className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === "cards" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2"
                onClick={() => setViewMode("cards")}
                aria-label="Cards view"
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
            </div>

            {hasRole("Admin", "Manager", "Engineer") && (
              <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="h-4 w-4" />
                    Add Machine
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Register Manufacturing Asset</DialogTitle>
                    <DialogDescription>
                      Add a new machine to live telemetry monitoring.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleCreate} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label>Machine ID</Label>
                        <Input
                          value={formState.machine_code}
                          onChange={(e) =>
                            setFormState({ ...formState, machine_code: e.target.value })
                          }
                          placeholder="CNC-11"
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>Machine Type</Label>
                        <Input
                          value={formState.machine_type}
                          onChange={(e) =>
                            setFormState({ ...formState, machine_type: e.target.value })
                          }
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label>Name</Label>
                      <Input
                        value={formState.name}
                        onChange={(e) =>
                          setFormState({ ...formState, name: e.target.value })
                        }
                        placeholder="5-Axis Precision Cell"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label>Production Line</Label>
                        <Input
                          value={formState.line}
                          onChange={(e) =>
                            setFormState({ ...formState, line: e.target.value })
                          }
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>Location</Label>
                        <Input
                          value={formState.location}
                          onChange={(e) =>
                            setFormState({ ...formState, location: e.target.value })
                          }
                          required
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label>Temp (°C)</Label>
                        <Input
                          type="number"
                          step="0.1"
                          value={formState.temperature}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              temperature: Number(e.target.value),
                            })
                          }
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>Pressure (bar)</Label>
                        <Input
                          type="number"
                          step="0.1"
                          value={formState.pressure}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              pressure: Number(e.target.value),
                            })
                          }
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>Vib (mm/s)</Label>
                        <Input
                          type="number"
                          step="0.01"
                          value={formState.vibration}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              vibration: Number(e.target.value),
                            })
                          }
                          required
                        />
                      </div>
                    </div>
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={createMutation.isPending}
                    >
                      {createMutation.isPending ? "Saving..." : "Register Asset"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="h-64 rounded-xl border bg-card animate-pulse" />
      ) : viewMode === "table" ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Monitored Machine Fleet ({machines.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-foreground"
                      onClick={() => toggleSort("machine_code")}
                    >
                      Machine ID <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </TableHead>
                  <TableHead>Asset & Line</TableHead>
                  <TableHead>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-foreground"
                      onClick={() => toggleSort("temperature")}
                    >
                      Temp (°C) <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-foreground"
                      onClick={() => toggleSort("pressure")}
                    >
                      Pressure (bar) <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-foreground"
                      onClick={() => toggleSort("vibration")}
                    >
                      Vibration <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-foreground"
                      onClick={() => toggleSort("runtime_hours")}
                    >
                      Runtime / Down <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-foreground"
                      onClick={() => toggleSort("health_score")}
                    >
                      Health <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {machines.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-mono font-semibold">
                      {m.machine_code}
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium text-sm">{m.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {m.line} • {m.location}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono">
                      <span
                        className={
                          m.temperature >= m.rated_temp_max
                            ? "text-destructive font-semibold"
                            : ""
                        }
                      >
                        {m.temperature.toFixed(1)}°C
                      </span>
                    </TableCell>
                    <TableCell className="font-mono">
                      <span
                        className={
                          m.pressure >= m.rated_pressure_max
                            ? "text-destructive font-semibold"
                            : ""
                        }
                      >
                        {m.pressure.toFixed(1)} bar
                      </span>
                    </TableCell>
                    <TableCell className="font-mono">
                      <span
                        className={
                          m.vibration >= m.rated_vibration_max
                            ? "text-destructive font-semibold"
                            : ""
                        }
                      >
                        {m.vibration.toFixed(2)} mm/s
                      </span>
                    </TableCell>
                    <TableCell className="text-xs font-mono">
                      {m.runtime_hours.toFixed(1)}h /{" "}
                      <span className="text-muted-foreground">
                        {m.downtime_hours.toFixed(1)}h
                      </span>
                    </TableCell>
                    <TableCell className="min-w-[130px]">
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-mono">
                          <span>{m.health_score.toFixed(1)}%</span>
                        </div>
                        <Progress
                          value={m.health_score}
                          indicatorClassName={healthColor(m.health_score)}
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(m.status)} className="capitalize">
                        {m.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {machines.map((m) => (
            <Card key={m.id} className="overflow-hidden">
              <CardHeader className="pb-3 flex flex-row items-start justify-between space-y-0">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary">
                      {m.machine_code}
                    </span>
                    <Badge variant={statusVariant(m.status)} className="capitalize">
                      {m.status}
                    </Badge>
                  </div>
                  <CardTitle className="text-base mt-1">{m.name}</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {m.line} • {m.location}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-muted-foreground">Health</span>
                  <p className="text-lg font-bold font-mono">
                    {m.health_score.toFixed(1)}%
                  </p>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <Progress
                  value={m.health_score}
                  indicatorClassName={healthColor(m.health_score)}
                />
                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="rounded-lg bg-muted/50 p-2">
                    <Thermometer className="h-3.5 w-3.5 mx-auto text-muted-foreground mb-1" />
                    <p className="text-xs font-mono font-semibold">
                      {m.temperature.toFixed(1)}°C
                    </p>
                    <p className="text-[10px] text-muted-foreground">Temp</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-2">
                    <Gauge className="h-3.5 w-3.5 mx-auto text-muted-foreground mb-1" />
                    <p className="text-xs font-mono font-semibold">
                      {m.pressure.toFixed(1)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">Bar</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-2">
                    <Waves className="h-3.5 w-3.5 mx-auto text-muted-foreground mb-1" />
                    <p className="text-xs font-mono font-semibold">
                      {m.vibration.toFixed(2)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">mm/s</p>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t">
                  <span className="inline-flex items-center gap-1">
                    <Activity className="h-3.5 w-3.5" />
                    Run: {m.runtime_hours}h | Down: {m.downtime_hours}h
                  </span>
                  <span>{formatDateTime(m.last_telemetry_at)}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

