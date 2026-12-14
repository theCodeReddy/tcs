import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BrainCircuit,
  Cpu,
  Lightbulb,
  Play,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import type { Machine, Prediction, RiskLevel } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

interface ModelMetrics {
  model_version: string;
  algorithm: string;
  training_samples: number;
  validation_samples: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  feature_importances: Record<string, number>;
}

function riskBadge(level: RiskLevel) {
  switch (level) {
    case "Critical":
      return "destructive";
    case "High":
    case "Medium":
      return "warning";
    case "Low":
      return "success";
  }
}

export function AIPredictionsPage() {
  const queryClient = useQueryClient();
  const [riskFilter, setRiskFilter] = useState("all");
  const [simResult, setSimResult] = useState<Prediction | null>(null);
  const [simInput, setSimInput] = useState({
    machine_id: 1,
    temperature: 88,
    pressure: 148,
    vibration: 4.3,
    runtime_hours: 1950,
    downtime_hours: 35,
  });

  const { data: predictions = [], isLoading } = useQuery<Prediction[]>({
    queryKey: ["ai-predictions", riskFilter],
    queryFn: async () => {
      const res = await api.get<Prediction[]>("/predictions", {
        params: {
          risk_level: riskFilter !== "all" ? riskFilter : undefined,
        },
      });
      return res.data;
    },
  });

  const { data: metrics } = useQuery<ModelMetrics>({
    queryKey: ["ai-model-metrics"],
    queryFn: async () => {
      const res = await api.get<ModelMetrics>("/predictions/model-metrics");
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

  const runFleetScan = useMutation({
    mutationFn: async () => {
      const res = await api.post<Prediction[]>("/predictions/run-fleet");
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["ai-predictions"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      void queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
  });

  const runSimulation = useMutation({
    mutationFn: async () => {
      const res = await api.post<Prediction>("/predictions/simulate", simInput);
      return res.data;
    },
    onSuccess: (data) => setSimResult(data),
  });

  const featureChart = metrics
    ? Object.entries(metrics.feature_importances).map(([k, v]) => ({
        feature: k.replace("_", " "),
        importance: Number((v * 100).toFixed(1)),
      }))
    : [];

  const handleSimulate = (e: React.FormEvent) => {
    e.preventDefault();
    runSimulation.mutate();
  };

  return (
    <div className="space-y-6">
      {/* Header & Model Accuracy */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <BrainCircuit className="h-5 w-5 text-primary" />
                Scikit-Learn Predictive Failure Engine
              </CardTitle>
              <CardDescription>
                {metrics?.algorithm ?? "RandomForestClassifier"} • Model{" "}
                {metrics?.model_version ?? "rf-ews-v1.0"}
              </CardDescription>
            </div>
            <Button
              onClick={() => runFleetScan.mutate()}
              disabled={runFleetScan.isPending}
            >
              <Play className="h-4 w-4" />
              {runFleetScan.isPending ? "Scanning Fleet..." : "Run Fleet AI Scan"}
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {metrics && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg border p-3 bg-muted/30">
                  <p className="text-xs text-muted-foreground">Validation Accuracy</p>
                  <p className="text-xl font-bold text-success">
                    {(metrics.accuracy * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-lg border p-3 bg-muted/30">
                  <p className="text-xs text-muted-foreground">Precision</p>
                  <p className="text-xl font-bold">
                    {(metrics.precision * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-lg border p-3 bg-muted/30">
                  <p className="text-xs text-muted-foreground">Recall</p>
                  <p className="text-xl font-bold">
                    {(metrics.recall * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-lg border p-3 bg-muted/30">
                  <p className="text-xs text-muted-foreground">F1 Score</p>
                  <p className="text-xl font-bold text-primary">
                    {(metrics.f1_score * 100).toFixed(1)}%
                  </p>
                </div>
              </div>
            )}
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={featureChart} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                  <XAxis type="number" unit="%" fontSize={11} />
                  <YAxis
                    dataKey="feature"
                    type="category"
                    width={110}
                    fontSize={11}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      borderColor: "hsl(var(--border))",
                    }}
                  />
                  <Bar
                    dataKey="importance"
                    name="Feature Importance (%)"
                    fill="#3b82f6"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* What-If Simulator */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-500" />
              What-If Risk Simulator
            </CardTitle>
            <CardDescription>
              Test sensor thresholds against the trained ML model
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSimulate} className="space-y-3">
              <div className="space-y-1">
                <Label>Reference Machine</Label>
                <Select
                  value={String(simInput.machine_id)}
                  onValueChange={(v) =>
                    setSimInput({ ...simInput, machine_id: Number(v) })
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
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Temp (°C)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    value={simInput.temperature}
                    onChange={(e) =>
                      setSimInput({
                        ...simInput,
                        temperature: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Pressure (bar)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    value={simInput.pressure}
                    onChange={(e) =>
                      setSimInput({
                        ...simInput,
                        pressure: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Vibration (mm/s)</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={simInput.vibration}
                    onChange={(e) =>
                      setSimInput({
                        ...simInput,
                        vibration: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Runtime (hrs)</Label>
                  <Input
                    type="number"
                    value={simInput.runtime_hours}
                    onChange={(e) =>
                      setSimInput({
                        ...simInput,
                        runtime_hours: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>
              <Button
                type="submit"
                className="w-full"
                variant="secondary"
                disabled={runSimulation.isPending}
              >
                Predict Failure Risk
              </Button>
            </form>

            {simResult && (
              <div className="rounded-lg border p-3 bg-muted/30 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Simulated Result</span>
                  <Badge variant={riskBadge(simResult.risk_level)}>
                    {simResult.risk_level} (
                    {Math.round(simResult.failure_probability * 100)}%)
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Est. RUL: <strong className="text-foreground">{simResult.estimated_rul_hours}h</strong> • Health: {simResult.predicted_health_score}%
                </p>
                <p className="text-xs">{simResult.recommendation}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Fleet Predictions List */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">
            Machine Risk Classification & Root Cause Analysis
          </h2>
          <p className="text-xs text-muted-foreground">
            Explainable failure probability, remaining useful life (RUL), and recommended interventions
          </p>
        </div>
        <Select value={riskFilter} onValueChange={setRiskFilter}>
          <SelectTrigger className="w-[155px]">
            <SelectValue placeholder="All Risk Levels" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Risk Levels</SelectItem>
            <SelectItem value="Critical">Critical</SelectItem>
            <SelectItem value="High">High</SelectItem>
            <SelectItem value="Medium">Medium</SelectItem>
            <SelectItem value="Low">Low</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="h-56 rounded-xl border bg-card animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {predictions.map((pred) => (
            <Card key={`${pred.machine_id}-${pred.id}`}>
              <CardHeader className="pb-3 flex flex-row items-start justify-between space-y-0">
                <div>
                  <div className="flex items-center gap-2">
                    <Cpu className="h-4 w-4 text-primary" />
                    <span className="font-mono font-bold text-sm">
                      {pred.machine_code}
                    </span>
                    <span className="text-sm font-semibold">
                      {pred.machine_name}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Est. RUL: <strong>{pred.estimated_rul_hours} hrs</strong> •
                    Predicted Health: <strong>{pred.predicted_health_score}%</strong>{" "}
                    • Confidence: {(pred.confidence_score * 100).toFixed(0)}%
                  </p>
                </div>
                <Badge variant={riskBadge(pred.risk_level)}>
                  {pred.risk_level} ({Math.round(pred.failure_probability * 100)}%)
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-destructive">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Root Cause Analysis
                  </div>
                  <p className="text-xs text-muted-foreground">{pred.root_cause}</p>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold">Contributing Telemetry Factors</p>
                  {pred.contributing_factors.map((f) => (
                    <div key={f.factor} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span>
                          {f.factor}{" "}
                          <span className="text-muted-foreground">({f.value})</span>
                        </span>
                        <span className="font-mono font-medium">
                          {Math.round(f.impact * 100)}%
                        </span>
                      </div>
                      <Progress value={f.impact * 100} />
                    </div>
                  ))}
                </div>

                <div className="rounded-lg border bg-primary/5 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                    <Lightbulb className="h-3.5 w-3.5" />
                    Recommended Action
                  </div>
                  <p className="text-xs">{pred.recommendation}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

