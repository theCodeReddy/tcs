import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Boxes,
  Download,
  PackagePlus,
  Plus,
  Search,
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
import type { InventoryItem, InventoryStatus } from "@/types";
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
import { formatCurrency } from "@/lib/utils";

function stockBadge(status: InventoryStatus) {
  switch (status) {
    case "in_stock":
      return "success";
    case "low_stock":
      return "warning";
    case "critical":
    case "out_of_stock":
      return "destructive";
  }
}

export function InventoryPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [openCreate, setOpenCreate] = useState(false);

  const [formState, setFormState] = useState({
    sku: "",
    material_name: "",
    category: "Raw Metals",
    quantity: 100,
    unit: "kg",
    min_threshold: 40,
    reorder_point: 80,
    unit_cost: 35,
    supplier_name: "",
    supplier_contact: "supply@partner.com",
    lead_time_days: 5,
  });

  const { data: items = [], isLoading } = useQuery<InventoryItem[]>({
    queryKey: ["inventory", search, statusFilter],
    queryFn: async () => {
      const res = await api.get<InventoryItem[]>("/inventory", {
        params: {
          search: search || undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
        },
      });
      return res.data;
    },
  });

  const createItem = useMutation({
    mutationFn: async () => {
      const res = await api.post<InventoryItem>("/inventory", formState);
      return res.data;
    },
    onSuccess: () => {
      setOpenCreate(false);
      setFormState({
        sku: "",
        material_name: "",
        category: "Raw Metals",
        quantity: 100,
        unit: "kg",
        min_threshold: 40,
        reorder_point: 80,
        unit_cost: 35,
        supplier_name: "",
        supplier_contact: "supply@partner.com",
        lead_time_days: 5,
      });
      void queryClient.invalidateQueries({ queryKey: ["inventory"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const restockMutation = useMutation({
    mutationFn: async ({
      id,
      quantity,
    }: {
      id: number;
      quantity: number;
    }) => {
      const res = await api.put<InventoryItem>(`/inventory/${id}`, { quantity });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["inventory"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const analytics = useMemo(() => {
    const shortages = items.filter((i) => i.status !== "in_stock");
    const totalValuation = items.reduce(
      (acc, i) => acc + i.quantity * i.unit_cost,
      0
    );
    const chartData = items.slice(0, 8).map((i) => ({
      sku: i.sku,
      quantity: i.quantity,
      threshold: i.min_threshold,
    }));
    return { shortages, totalValuation, chartData };
  }, [items]);

  const exportInventoryCsv = () => {
    const header = [
      "SKU",
      "Material",
      "Category",
      "Quantity",
      "Unit",
      "Min Threshold",
      "Status",
      "Supplier",
    ].join(",");
    const rows = items.map((i) =>
      [
        i.sku,
        `"${i.material_name}"`,
        `"${i.category}"`,
        i.quantity,
        i.unit,
        i.min_threshold,
        i.status,
        `"${i.supplier_name}"`,
      ].join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "inventory-stock-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createItem.mutate();
  };

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Total Tracked SKUs</p>
              <p className="text-2xl font-bold mt-1">{items.length}</p>
            </div>
            <Boxes className="h-5 w-5 text-primary" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Shortage Alerts</p>
              <p className="text-2xl font-bold mt-1 text-destructive">
                {analytics.shortages.length}
              </p>
            </div>
            <AlertTriangle className="h-5 w-5 text-destructive" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Stock Valuation</p>
            <p className="text-2xl font-bold mt-1">
              {formatCurrency(analytics.totalValuation)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Active Suppliers</p>
            <p className="text-2xl font-bold mt-1">
              {new Set(items.map((i) => i.supplier_name)).size}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Shortage Banner + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              Stock Level vs Safety Threshold
            </CardTitle>
            <CardDescription>
              Identify materials approaching critical reorder thresholds
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="sku" fontSize={11} />
                <YAxis fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    borderColor: "hsl(var(--border))",
                  }}
                />
                <Legend />
                <Bar dataKey="quantity" name="On Hand" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="threshold" name="Min Threshold" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Active Shortage Warnings</CardTitle>
            <CardDescription>Immediate supplier replenishment queue</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {analytics.shortages.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                All materials are adequately stocked.
              </p>
            ) : (
              analytics.shortages.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border p-3 space-y-1.5 bg-destructive/5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">
                      {item.material_name}
                    </span>
                    <Badge variant={stockBadge(item.status)} className="capitalize">
                      {item.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {item.quantity} {item.unit} left (Min: {item.min_threshold}) •{" "}
                    {item.supplier_name}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Inventory Table */}
      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <CardTitle className="text-base">Materials & Spare Parts</CardTitle>
            <CardDescription>
              Full supplier directory, stock levels, and one-click replenishment
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SKU or supplier..."
                className="pl-9 w-48"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="in_stock">In Stock</SelectItem>
                <SelectItem value="low_stock">Low Stock</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="out_of_stock">Out of Stock</SelectItem>
              </SelectContent>
            </Select>

            <Button variant="outline" size="sm" onClick={exportInventoryCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>

            <Dialog open={openCreate} onOpenChange={setOpenCreate}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  Add Material
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Material / Spare Part</DialogTitle>
                  <DialogDescription>
                    Register a new inventory item and safety stock threshold.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>SKU</Label>
                      <Input
                        value={formState.sku}
                        onChange={(e) =>
                          setFormState({ ...formState, sku: e.target.value })
                        }
                        placeholder="MAT-STL-08"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Category</Label>
                      <Input
                        value={formState.category}
                        onChange={(e) =>
                          setFormState({ ...formState, category: e.target.value })
                        }
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Material Name</Label>
                    <Input
                      value={formState.material_name}
                      onChange={(e) =>
                        setFormState({ ...formState, material_name: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <Label>Quantity</Label>
                      <Input
                        type="number"
                        min={0}
                        value={formState.quantity}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            quantity: Number(e.target.value),
                          })
                        }
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Min Threshold</Label>
                      <Input
                        type="number"
                        min={0}
                        value={formState.min_threshold}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            min_threshold: Number(e.target.value),
                          })
                        }
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Unit</Label>
                      <Input
                        value={formState.unit}
                        onChange={(e) =>
                          setFormState({ ...formState, unit: e.target.value })
                        }
                        required
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Supplier Name</Label>
                      <Input
                        value={formState.supplier_name}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            supplier_name: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Unit Cost ($)</Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.1"
                        value={formState.unit_cost}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            unit_cost: Number(e.target.value),
                          })
                        }
                        required
                      />
                    </div>
                  </div>
                  <Button type="submit" className="w-full" disabled={createItem.isPending}>
                    {createItem.isPending ? "Saving..." : "Add to Inventory"}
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
                  <TableHead>SKU</TableHead>
                  <TableHead>Material</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Stock / Threshold</TableHead>
                  <TableHead>Supplier & Lead Time</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Restock</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono font-semibold">
                      {item.sku}
                    </TableCell>
                    <TableCell className="font-medium">
                      {item.material_name}
                    </TableCell>
                    <TableCell>{item.category}</TableCell>
                    <TableCell className="font-mono">
                      {item.quantity} {item.unit}{" "}
                      <span className="text-xs text-muted-foreground">
                        (Min {item.min_threshold})
                      </span>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">{item.supplier_name}</p>
                      <p className="text-xs text-muted-foreground">
                        Lead: {item.lead_time_days}d • {item.supplier_contact}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant={stockBadge(item.status)} className="capitalize">
                        {item.status.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={restockMutation.isPending}
                        onClick={() =>
                          restockMutation.mutate({
                            id: item.id,
                            quantity: item.quantity + item.reorder_point,
                          })
                        }
                      >
                        <PackagePlus className="h-3.5 w-3.5" />
                        +{item.reorder_point}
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

