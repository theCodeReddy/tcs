import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Factory, Plus, Search, TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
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
import type { Machine, ProductionOrder, ProductionStatus, ShiftType } from "@/types";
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

function orderStatusVariant(status: ProductionStatus) {
  switch (status) {
    case "completed":
      return "success";
    case "in_progress":
      return "default";
    case "delayed":
      return "warning";
    case "halted":
      return "destructive";
    default:
      return "secondary";
  }
}

export function ProductionPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [shiftFilter, setShiftFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [openCreate, setOpenCreate] = useState(false);

  const [formState, setFormState] = useState({
    order_code: "",
    machine_id: 1,
    product_name: "",
    target_quantity: 500,
    actual_output: 120,
    shift: "Morning" as ShiftType,
    status: "in_progress" as ProductionStatus,
  });

  const { data: orders = [], isLoading } = useQuery<ProductionOrder[]>({
    queryKey: ["production-orders", search, shiftFilter, statusFilter],
    queryFn: async () => {
      const res = await api.get<ProductionOrder[]>("/production", {
        params: {
          search: search || undefined,
          shift: shiftFilter !== "all" ? shiftFilter : undefined,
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

  const createOrder = useMutation({
    mutationFn: async () => {
      const res = await api.post<ProductionOrder>("/production", formState);
      return res.data;
    },
    onSuccess: () => {
      setOpenCreate(false);
      setFormState({
        order_code: "",
        machine_id: machines[0]?.id ?? 1,
        product_name: "",
        target_quantity: 500,
        actual_output: 0,
        shift: "Morning",
        status: "in_progress",
      });
      void queryClient.invalidateQueries({ queryKey: ["production-orders"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const updateProgress = useMutation({
    mutationFn: async ({
      id,
      actual_output,
    }: {
      id: number;
      actual_output: number;
    }) => {
      const res = await api.put<ProductionOrder>(`/production/${id}`, {
        actual_output,
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["production-orders"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const metrics = useMemo(() => {
    const totalTarget = orders.reduce((acc, o) => acc + o.target_quantity, 0);
    const totalActual = orders.reduce((acc, o) => acc + o.actual_output, 0);
    const avgEff =
      orders.length > 0
        ? orders.reduce((acc, o) => acc + o.efficiency, 0) / orders.length
        : 0;
    const delayedOrHalted = orders.filter(
      (o) => o.status === "delayed" || o.status === "halted"
    ).length;

    const shiftMap = new Map<
      string,
      { shift: string; target: number; actual: number; efficiency: number; count: number }
    >();
    for (const sh of ["Morning", "Afternoon", "Night"]) {
      shiftMap.set(sh, { shift: sh, target: 0, actual: 0, efficiency: 0, count: 0 });
    }
    for (const o of orders) {
      const entry = shiftMap.get(o.shift);
      if (entry) {
        entry.target += o.target_quantity;
        entry.actual += o.actual_output;
        entry.count += 1;
      }
    }
    const shiftChart = Array.from(shiftMap.values()).map((s) => ({
      ...s,
      efficiency: s.target > 0 ? Number(((s.actual / s.target) * 100).toFixed(1)) : 0,
    }));

    return {
      totalTarget,
      totalActual,
      avgEff: Number(avgEff.toFixed(1)),
      delayedOrHalted,
      shiftChart,
    };
  }, [orders]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createOrder.mutate();
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Total Output / Target</p>
            <p className="text-2xl font-bold mt-1">
              {metrics.totalActual.toLocaleString()}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                / {metrics.totalTarget.toLocaleString()}
              </span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Average Shift Efficiency</p>
            <p className="text-2xl font-bold mt-1 text-primary">
              {metrics.avgEff}%
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Active Work Orders</p>
            <p className="text-2xl font-bold mt-1">{orders.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Delayed / Halted Orders</p>
            <p
              className={`text-2xl font-bold mt-1 ${
                metrics.delayedOrHalted > 0 ? "text-destructive" : "text-success"
              }`}
            >
              {metrics.delayedOrHalted}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Factory className="h-4 w-4 text-primary" />
              Target vs Actual Output by Shift
            </CardTitle>
            <CardDescription>
              Units completed relative to scheduled shift quota
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.shiftChart}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="shift" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    borderColor: "hsl(var(--border))",
                  }}
                />
                <Legend />
                <Bar dataKey="target" name="Target" fill="#64748b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="actual" name="Output" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-success" />
              Order Efficiency Trend (%)
            </CardTitle>
            <CardDescription>
              Throughput efficiency across active production orders
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={orders.slice(0, 10)}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="order_code" fontSize={11} />
                <YAxis domain={[0, 110]} fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    borderColor: "hsl(var(--border))",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="efficiency"
                  name="Efficiency %"
                  stroke="#22c55e"
                  fill="#22c55e"
                  fillOpacity={0.2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Filters + Table */}
      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <CardTitle className="text-base">Production Orders</CardTitle>
            <CardDescription>
              Track output progress, machine assignment, and shift efficiency
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search order or product..."
                className="pl-9 w-48"
              />
            </div>
            <Select value={shiftFilter} onValueChange={setShiftFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="All Shifts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Shifts</SelectItem>
                <SelectItem value="Morning">Morning</SelectItem>
                <SelectItem value="Afternoon">Afternoon</SelectItem>
                <SelectItem value="Night">Night</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[145px]">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="delayed">Delayed</SelectItem>
                <SelectItem value="halted">Halted</SelectItem>
              </SelectContent>
            </Select>

            <Dialog open={openCreate} onOpenChange={setOpenCreate}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  New Order
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Production Order</DialogTitle>
                  <DialogDescription>
                    Assign a new production batch to a monitored machine.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Order Code</Label>
                      <Input
                        value={formState.order_code}
                        onChange={(e) =>
                          setFormState({ ...formState, order_code: e.target.value })
                        }
                        placeholder="PO-2026-120"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Shift</Label>
                      <Select
                        value={formState.shift}
                        onValueChange={(v) =>
                          setFormState({ ...formState, shift: v as ShiftType })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Morning">Morning</SelectItem>
                          <SelectItem value="Afternoon">Afternoon</SelectItem>
                          <SelectItem value="Night">Night</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Product Name</Label>
                    <Input
                      value={formState.product_name}
                      onChange={(e) =>
                        setFormState({ ...formState, product_name: e.target.value })
                      }
                      placeholder="Precision Rotor Housing"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Assigned Machine</Label>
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
                      <Label>Target Quantity</Label>
                      <Input
                        type="number"
                        min={1}
                        value={formState.target_quantity}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            target_quantity: Number(e.target.value),
                          })
                        }
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Initial Output</Label>
                      <Input
                        type="number"
                        min={0}
                        value={formState.actual_output}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            actual_output: Number(e.target.value),
                          })
                        }
                        required
                      />
                    </div>
                  </div>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={createOrder.isPending}
                  >
                    {createOrder.isPending ? "Creating..." : "Create Production Order"}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="h-48 rounded-lg bg-muted/40 animate-pulse" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Machine</TableHead>
                  <TableHead>Shift</TableHead>
                  <TableHead>Output / Target</TableHead>
                  <TableHead>Efficiency</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Quick Log</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-mono font-semibold">
                      {order.order_code}
                    </TableCell>
                    <TableCell className="font-medium">{order.product_name}</TableCell>
                    <TableCell className="text-xs">
                      <span className="font-mono font-semibold">
                        {order.machine_code}
                      </span>{" "}
                      <span className="text-muted-foreground">
                        {order.machine_name}
                      </span>
                    </TableCell>
                    <TableCell>{order.shift}</TableCell>
                    <TableCell className="font-mono">
                      {order.actual_output} / {order.target_quantity}
                    </TableCell>
                    <TableCell className="min-w-[130px]">
                      <div className="space-y-1">
                        <span className="text-xs font-mono font-semibold">
                          {order.efficiency.toFixed(1)}%
                        </span>
                        <Progress
                          value={Math.min(100, order.efficiency)}
                          indicatorClassName={
                            order.efficiency >= 85
                              ? "bg-success"
                              : order.efficiency >= 65
                              ? "bg-amber-500"
                              : "bg-destructive"
                          }
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={orderStatusVariant(order.status)}
                        className="capitalize"
                      >
                        {order.status.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={
                          order.status === "completed" || updateProgress.isPending
                        }
                        onClick={() =>
                          updateProgress.mutate({
                            id: order.id,
                            actual_output: Math.min(
                              order.target_quantity,
                              order.actual_output + 25
                            ),
                          })
                        }
                      >
                        +25 Units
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

