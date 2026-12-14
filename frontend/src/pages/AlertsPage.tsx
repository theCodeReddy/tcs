import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  BellRing,
  CheckCheck,
  CheckCircle2,
  Plus,
} from "lucide-react";
import { api } from "@/lib/api";
import type { AlertItem, AlertSeverity, AlertSource, AlertStatus } from "@/types";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateTime } from "@/lib/utils";

function severityBadge(sev: AlertSeverity) {
  switch (sev) {
    case "critical":
      return "destructive";
    case "warning":
      return "warning";
    case "success":
      return "success";
    default:
      return "default";
  }
}

export function AlertsPage() {
  const queryClient = useQueryClient();
  const [severityFilter, setSeverityFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [openCreate, setOpenCreate] = useState(false);

  const [formState, setFormState] = useState({
    source: "system" as AlertSource,
    severity: "warning" as AlertSeverity,
    title: "",
    message: "",
  });

  const { data: alerts = [], isLoading } = useQuery<AlertItem[]>({
    queryKey: ["alerts", severityFilter, sourceFilter],
    queryFn: async () => {
      const res = await api.get<AlertItem[]>("/alerts", {
        params: {
          severity: severityFilter !== "all" ? severityFilter : undefined,
          source: sourceFilter !== "all" ? sourceFilter : undefined,
        },
      });
      return res.data;
    },
    refetchInterval: 15000,
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: AlertStatus }) => {
      const res = await api.put<AlertItem>(`/alerts/${id}/status`, { status });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["alerts"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const createAlert = useMutation({
    mutationFn: async () => {
      const res = await api.post<AlertItem>("/alerts", formState);
      return res.data;
    },
    onSuccess: () => {
      setOpenCreate(false);
      setFormState({
        source: "system",
        severity: "warning",
        title: "",
        message: "",
      });
      void queryClient.invalidateQueries({ queryKey: ["alerts"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const counts = useMemo(() => {
    const critical = alerts.filter(
      (a) => a.severity === "critical" && a.status !== "resolved"
    ).length;
    const warning = alerts.filter(
      (a) => a.severity === "warning" && a.status !== "resolved"
    ).length;
    const resolved = alerts.filter((a) => a.status === "resolved").length;
    const activeList = alerts.filter((a) => a.status !== "resolved");
    const historyList = alerts.filter((a) => a.status === "resolved");
    return { critical, warning, resolved, activeList, historyList };
  }, [alerts]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createAlert.mutate();
  };

  const renderAlertCard = (alert: AlertItem) => (
    <div
      key={alert.id}
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border p-4 bg-card"
    >
      <div className="flex items-start gap-3 min-w-0">
        {alert.severity === "critical" ? (
          <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
        ) : alert.severity === "warning" ? (
          <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
        )}
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-muted-foreground">
              {alert.alert_code}
            </span>
            <Badge variant={severityBadge(alert.severity)} className="capitalize">
              {alert.severity}
            </Badge>
            <Badge variant="outline" className="capitalize">
              {alert.source.replace("_", " ")}
            </Badge>
            {alert.machine_code && (
              <Badge variant="secondary" className="font-mono">
                {alert.machine_code}
              </Badge>
            )}
          </div>
          <p className="font-semibold text-sm">{alert.title}</p>
          <p className="text-xs text-muted-foreground">{alert.message}</p>
          <p className="text-[11px] text-muted-foreground">
            Created: {formatDateTime(alert.created_at)}
            {alert.resolved_at && ` • Resolved: ${formatDateTime(alert.resolved_at)}`}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Badge
          variant={alert.status === "resolved" ? "success" : "outline"}
          className="capitalize"
        >
          {alert.status}
        </Badge>
        {alert.status === "active" && (
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              updateStatus.mutate({ id: alert.id, status: "acknowledged" })
            }
          >
            Acknowledge
          </Button>
        )}
        {alert.status !== "resolved" && (
          <Button
            size="sm"
            onClick={() =>
              updateStatus.mutate({ id: alert.id, status: "resolved" })
            }
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Resolve
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-destructive/30">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Critical Active Alerts</p>
              <p className="text-2xl font-bold text-destructive mt-1">
                {counts.critical}
              </p>
            </div>
            <AlertCircle className="h-6 w-6 text-destructive" />
          </CardContent>
        </Card>
        <Card className="border-amber-500/30">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Warning Alerts</p>
              <p className="text-2xl font-bold text-amber-500 mt-1">
                {counts.warning}
              </p>
            </div>
            <AlertTriangle className="h-6 w-6 text-amber-500" />
          </CardContent>
        </Card>
        <Card className="border-success/30">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Resolved / Success</p>
              <p className="text-2xl font-bold text-success mt-1">
                {counts.resolved}
              </p>
            </div>
            <CheckCircle2 className="h-6 w-6 text-success" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <BellRing className="h-4 w-4 text-primary" />
              Disruption Alert Center
            </CardTitle>
            <CardDescription>
              Real-time triage across AI predictions, machines, quality, and inventory
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={severityFilter} onValueChange={setSeverityFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="All Severities" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Severities</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="warning">Warning</SelectItem>
                <SelectItem value="success">Success</SelectItem>
                <SelectItem value="info">Info</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sourceFilter} onValueChange={setSourceFilter}>
              <SelectTrigger className="w-[145px]">
                <SelectValue placeholder="All Sources" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sources</SelectItem>
                <SelectItem value="ai_engine">AI Engine</SelectItem>
                <SelectItem value="machine">Machine</SelectItem>
                <SelectItem value="inventory">Inventory</SelectItem>
                <SelectItem value="quality">Quality</SelectItem>
                <SelectItem value="maintenance">Maintenance</SelectItem>
                <SelectItem value="system">System</SelectItem>
              </SelectContent>
            </Select>

            <Dialog open={openCreate} onOpenChange={setOpenCreate}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  Raise Alert
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Operational Alert</DialogTitle>
                  <DialogDescription>
                    Broadcast a manual warning or disruption notice to plant operators.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Severity</Label>
                      <Select
                        value={formState.severity}
                        onValueChange={(v) =>
                          setFormState({
                            ...formState,
                            severity: v as AlertSeverity,
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="critical">Critical</SelectItem>
                          <SelectItem value="warning">Warning</SelectItem>
                          <SelectItem value="success">Success</SelectItem>
                          <SelectItem value="info">Info</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Source</Label>
                      <Select
                        value={formState.source}
                        onValueChange={(v) =>
                          setFormState({
                            ...formState,
                            source: v as AlertSource,
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="system">System</SelectItem>
                          <SelectItem value="machine">Machine</SelectItem>
                          <SelectItem value="inventory">Inventory</SelectItem>
                          <SelectItem value="quality">Quality</SelectItem>
                          <SelectItem value="maintenance">Maintenance</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Title</Label>
                    <Input
                      value={formState.title}
                      onChange={(e) =>
                        setFormState({ ...formState, title: e.target.value })
                      }
                      placeholder="Shift Changeover Safety Check"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Message</Label>
                    <Input
                      value={formState.message}
                      onChange={(e) =>
                        setFormState({ ...formState, message: e.target.value })
                      }
                      placeholder="Detailed instructions for operators..."
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={createAlert.isPending}
                  >
                    {createAlert.isPending ? "Submitting..." : "Publish Alert"}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>

        <CardContent>
          <Tabs defaultValue="active">
            <TabsList>
              <TabsTrigger value="active">
                Active & Acknowledged ({counts.activeList.length})
              </TabsTrigger>
              <TabsTrigger value="history">
                Alert History ({counts.historyList.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="active" className="space-y-3">
              {isLoading ? (
                <div className="h-40 rounded-lg bg-muted/40 animate-pulse" />
              ) : counts.activeList.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  All active alerts have been resolved.
                </p>
              ) : (
                counts.activeList.map(renderAlertCard)
              )}
            </TabsContent>

            <TabsContent value="history" className="space-y-3">
              {counts.historyList.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  No resolved alert history yet.
                </p>
              ) : (
                counts.historyList.map(renderAlertCard)
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

