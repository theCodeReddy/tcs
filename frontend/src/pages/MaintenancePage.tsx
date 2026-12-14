import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  DollarSign,
  Plus,
  Wrench,
} from "lucide-react";
import { api } from "@/lib/api";
import type {
  Machine,
  MaintenanceRecord,
  MaintenanceStatus,
  MaintenanceType,
  PriorityLevel,
} from "@/types";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCurrency, formatDateTime } from "@/lib/utils";

function mntStatusVariant(status: MaintenanceStatus) {
  switch (status) {
    case "completed":
      return "success";
    case "in_progress":
      return "default";
    case "overdue":
      return "destructive";
    default:
      return "warning";
  }
}

export function MaintenancePage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [openCreate, setOpenCreate] = useState(false);

  const [formState, setFormState] = useState({
    ticket_code: "",
    machine_id: 1,
    maintenance_type: "preventive" as MaintenanceType,
    title: "",
    description: "",
    technician_name: "Jordan Hayes",
    scheduled_date: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    cost: 650,
    priority: "medium" as PriorityLevel,
  });

  const { data: records = [], isLoading } = useQuery<MaintenanceRecord[]>({
    queryKey: ["maintenance-records", statusFilter],
    queryFn: async () => {
      const res = await api.get<MaintenanceRecord[]>("/maintenance", {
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

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<MaintenanceRecord>("/maintenance", {
        ...formState,
        scheduled_date: new Date(formState.scheduled_date).toISOString(),
      });
      return res.data;
    },
    onSuccess: () => {
      setOpenCreate(false);
      setFormState({
        ticket_code: "",
        machine_id: machines[0]?.id ?? 1,
        maintenance_type: "preventive",
        title: "",
        description: "",
        technician_name: "Jordan Hayes",
        scheduled_date: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
        cost: 650,
        priority: "medium",
      });
      void queryClient.invalidateQueries({ queryKey: ["maintenance-records"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: number;
      status: MaintenanceStatus;
    }) => {
      const res = await api.put<MaintenanceRecord>(`/maintenance/${id}`, { status });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["maintenance-records"] });
      void queryClient.invalidateQueries({ queryKey: ["machines"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const stats = useMemo(() => {
    const totalCost = records.reduce((acc, r) => acc + r.cost, 0);
    const upcoming = records.filter(
      (r) => r.status === "scheduled" || r.status === "in_progress"
    );
    const overdue = records.filter((r) => r.status === "overdue");
    const completed = records.filter((r) => r.status === "completed");
    return { totalCost, upcoming, overdue, completed };
  }, [records]);

  const calendarDays = useMemo(() => {
    const base = new Date();
    const days: Array<{
      dateKey: string;
      label: string;
      items: MaintenanceRecord[];
    }> = [];
    for (let offset = -2; offset <= 11; offset++) {
      const d = new Date(base);
      d.setDate(base.getDate() + offset);
      const key = d.toISOString().slice(0, 10);
      const items = records.filter(
        (r) => r.scheduled_date.slice(0, 10) === key
      );
      days.push({
        dateKey: key,
        label: d.toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
        }),
        items,
      });
    }
    return days;
  }, [records]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Upcoming & Active</p>
              <p className="text-2xl font-bold mt-1">{stats.upcoming.length}</p>
            </div>
            <Wrench className="h-5 w-5 text-primary" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Overdue Tickets</p>
              <p className="text-2xl font-bold mt-1 text-destructive">
                {stats.overdue.length}
              </p>
            </div>
            <Clock className="h-5 w-5 text-destructive" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Completed Services</p>
              <p className="text-2xl font-bold mt-1 text-success">
                {stats.completed.length}
              </p>
            </div>
            <CheckCircle2 className="h-5 w-5 text-success" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Total Maintenance Cost</p>
              <p className="text-2xl font-bold mt-1">
                {formatCurrency(stats.totalCost)}
              </p>
            </div>
            <DollarSign className="h-5 w-5 text-amber-500" />
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs: Schedules Table / Calendar / History */}
      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <CardTitle className="text-base">
              Maintenance Operations & Work Orders
            </CardTitle>
            <CardDescription>
              Manage preventive schedules, predictive interventions, technicians, and costs
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[155px]">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>

            <Dialog open={openCreate} onOpenChange={setOpenCreate}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  Schedule Maintenance
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Schedule Maintenance Work Order</DialogTitle>
                  <DialogDescription>
                    Assign a technician and target window for machine servicing.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Ticket Code</Label>
                      <Input
                        value={formState.ticket_code}
                        onChange={(e) =>
                          setFormState({ ...formState, ticket_code: e.target.value })
                        }
                        placeholder="MNT-4099"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Type</Label>
                      <Select
                        value={formState.maintenance_type}
                        onValueChange={(v) =>
                          setFormState({
                            ...formState,
                            maintenance_type: v as MaintenanceType,
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="preventive">Preventive</SelectItem>
                          <SelectItem value="predictive">Predictive</SelectItem>
                          <SelectItem value="corrective">Corrective</SelectItem>
                        </SelectContent>
                      </Select>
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
                  <div className="space-y-1">
                    <Label>Work Order Title</Label>
                    <Input
                      value={formState.title}
                      onChange={(e) =>
                        setFormState({ ...formState, title: e.target.value })
                      }
                      placeholder="Bearing Inspection & Alignment"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Technician</Label>
                      <Input
                        value={formState.technician_name}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            technician_name: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Priority</Label>
                      <Select
                        value={formState.priority}
                        onValueChange={(v) =>
                          setFormState({ ...formState, priority: v as PriorityLevel })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="critical">Critical</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Scheduled Date</Label>
                      <Input
                        type="datetime-local"
                        value={formState.scheduled_date}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            scheduled_date: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Estimated Cost ($)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={formState.cost}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            cost: Number(e.target.value),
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
                    {createMutation.isPending ? "Scheduling..." : "Create Work Order"}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>

        <CardContent>
          <Tabs defaultValue="list">
            <TabsList>
              <TabsTrigger value="list">Work Orders</TabsTrigger>
              <TabsTrigger value="calendar">
                <CalendarIcon className="h-3.5 w-3.5 mr-1.5" />
                14-Day Schedule Calendar
              </TabsTrigger>
              <TabsTrigger value="history">Service History</TabsTrigger>
            </TabsList>

            <TabsContent value="list">
              {isLoading ? (
                <div className="h-44 rounded-lg bg-muted/40 animate-pulse" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ticket</TableHead>
                      <TableHead>Machine</TableHead>
                      <TableHead>Task & Type</TableHead>
                      <TableHead>Technician</TableHead>
                      <TableHead>Scheduled</TableHead>
                      <TableHead>Cost</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {records.map((rec) => (
                      <TableRow key={rec.id}>
                        <TableCell className="font-mono font-semibold">
                          {rec.ticket_code}
                        </TableCell>
                        <TableCell>
                          <span className="font-mono font-semibold">
                            {rec.machine_code}
                          </span>
                        </TableCell>
                        <TableCell>
                          <p className="font-medium text-sm">{rec.title}</p>
                          <p className="text-xs text-muted-foreground capitalize">
                            {rec.maintenance_type} • {rec.priority} priority
                          </p>
                        </TableCell>
                        <TableCell>{rec.technician_name}</TableCell>
                        <TableCell className="text-xs">
                          {formatDateTime(rec.scheduled_date)}
                        </TableCell>
                        <TableCell className="font-mono">
                          {formatCurrency(rec.cost)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={mntStatusVariant(rec.status)}
                            className="capitalize"
                          >
                            {rec.status.replace("_", " ")}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right space-x-1">
                          {rec.status === "scheduled" || rec.status === "overdue" ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                statusMutation.mutate({
                                  id: rec.id,
                                  status: "in_progress",
                                })
                              }
                            >
                              Start
                            </Button>
                          ) : null}
                          {rec.status !== "completed" && (
                            <Button
                              size="sm"
                              onClick={() =>
                                statusMutation.mutate({
                                  id: rec.id,
                                  status: "completed",
                                })
                              }
                            >
                              Complete
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </TabsContent>

            <TabsContent value="calendar">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
                {calendarDays.map((day) => (
                  <div
                    key={day.dateKey}
                    className="rounded-lg border p-3 min-h-[120px] bg-muted/20 space-y-2"
                  >
                    <p className="text-xs font-semibold border-b pb-1">
                      {day.label}
                    </p>
                    {day.items.length === 0 ? (
                      <p className="text-[11px] text-muted-foreground">
                        No scheduled tasks
                      </p>
                    ) : (
                      day.items.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-md border bg-card p-2 text-[11px] space-y-1"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono font-bold">
                              {item.machine_code}
                            </span>
                            <Badge
                              variant={mntStatusVariant(item.status)}
                              className="text-[9px] px-1 py-0"
                            >
                              {item.priority}
                            </Badge>
                          </div>
                          <p className="line-clamp-2 font-medium">{item.title}</p>
                        </div>
                      ))
                    )}
                  </div>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="history">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ticket</TableHead>
                    <TableHead>Machine</TableHead>
                    <TableHead>Service Description</TableHead>
                    <TableHead>Technician</TableHead>
                    <TableHead>Completed Date</TableHead>
                    <TableHead>Cost</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.completed.map((rec) => (
                    <TableRow key={rec.id}>
                      <TableCell className="font-mono font-semibold">
                        {rec.ticket_code}
                      </TableCell>
                      <TableCell className="font-mono">{rec.machine_code}</TableCell>
                      <TableCell>{rec.title}</TableCell>
                      <TableCell>{rec.technician_name}</TableCell>
                      <TableCell className="text-xs">
                        {rec.completed_date
                          ? formatDateTime(rec.completed_date)
                          : "—"}
                      </TableCell>
                      <TableCell className="font-mono">
                        {formatCurrency(rec.cost)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

