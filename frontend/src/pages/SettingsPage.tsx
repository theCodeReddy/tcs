import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  CheckCircle2,
  Moon,
  Save,
  Sliders,
  Sun,
  User as UserIcon,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import type { ShiftType, SystemSettingItem, User } from "@/types";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function SettingsPage() {
  const { user, refreshUser, hasRole } = useAuth();
  const { theme, setTheme } = useTheme();
  const queryClient = useQueryClient();

  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [profile, setProfile] = useState({
    full_name: user?.full_name ?? "",
    department: user?.department ?? "",
    shift: (user?.shift ?? "Morning") as ShiftType,
    notification_email: user?.notification_email ?? true,
    notification_critical_only: user?.notification_critical_only ?? false,
  });

  const [configMap, setConfigMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (user) {
      setProfile({
        full_name: user.full_name,
        department: user.department,
        shift: user.shift,
        notification_email: user.notification_email,
        notification_critical_only: user.notification_critical_only,
      });
    }
  }, [user]);

  const { data: systemSettings = [] } = useQuery<SystemSettingItem[]>({
    queryKey: ["system-settings"],
    queryFn: async () => {
      const res = await api.get<SystemSettingItem[]>("/settings");
      return res.data;
    },
  });

  const { data: workforce = [] } = useQuery<User[]>({
    queryKey: ["workforce-users"],
    queryFn: async () => {
      const res = await api.get<User[]>("/auth/users");
      return res.data;
    },
    enabled: hasRole("Admin", "Manager"),
  });

  useEffect(() => {
    const map: Record<string, string> = {};
    for (const item of systemSettings) {
      map[item.key] = item.value;
    }
    setConfigMap(map);
  }, [systemSettings]);

  const notifySaved = (msg: string) => {
    setSavedBanner(msg);
    setTimeout(() => setSavedBanner(null), 3500);
  };

  const saveProfileMutation = useMutation({
    mutationFn: async (extra?: Record<string, unknown>) => {
      const res = await api.put<User>("/auth/me", {
        ...profile,
        theme_preference: theme,
        ...extra,
      });
      return res.data;
    },
    onSuccess: async () => {
      await refreshUser();
      notifySaved("Profile & notification preferences saved.");
    },
  });

  const saveSystemMutation = useMutation({
    mutationFn: async () => {
      const res = await api.put<SystemSettingItem[]>("/settings", {
        settings: configMap,
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["system-settings"] });
      notifySaved("System configuration updated.");
    },
  });

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveProfileMutation.mutate(undefined);
  };

  const handleThemeSelect = (nextTheme: "light" | "dark") => {
    setTheme(nextTheme);
    saveProfileMutation.mutate({ theme_preference: nextTheme });
  };

  return (
    <div className="space-y-6">
      {savedBanner && (
        <div className="flex items-center gap-2 rounded-lg border border-success/40 bg-success/10 px-4 py-2.5 text-sm text-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedBanner}</span>
        </div>
      )}

      <Tabs defaultValue="profile" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="profile">
            <UserIcon className="h-3.5 w-3.5 mr-1.5" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="theme">
            {theme === "dark" ? (
              <Moon className="h-3.5 w-3.5 mr-1.5" />
            ) : (
              <Sun className="h-3.5 w-3.5 mr-1.5" />
            )}
            Theme
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <Bell className="h-3.5 w-3.5 mr-1.5" />
            Notifications
          </TabsTrigger>
          <TabsTrigger value="system">
            <Sliders className="h-3.5 w-3.5 mr-1.5" />
            System Config
          </TabsTrigger>
          {hasRole("Admin", "Manager") && (
            <TabsTrigger value="workforce">
              <Users className="h-3.5 w-3.5 mr-1.5" />
              Workforce & Roles
            </TabsTrigger>
          )}
        </TabsList>

        {/* Profile */}
        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Operator Profile</CardTitle>
              <CardDescription>
                Manage your identity, plant department, and shift assignment
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleProfileSubmit} className="space-y-4 max-w-lg">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Full Name</Label>
                    <Input
                      value={profile.full_name}
                      onChange={(e) =>
                        setProfile({ ...profile, full_name: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Role</Label>
                    <Input value={user?.role ?? ""} disabled />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Department</Label>
                    <Input
                      value={profile.department}
                      onChange={(e) =>
                        setProfile({ ...profile, department: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Assigned Shift</Label>
                    <Select
                      value={profile.shift}
                      onValueChange={(v) =>
                        setProfile({ ...profile, shift: v as ShiftType })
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
                <Button
                  type="submit"
                  disabled={saveProfileMutation.isPending}
                >
                  <Save className="h-4 w-4" />
                  Save Profile
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Theme */}
        <TabsContent value="theme">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Interface Theme</CardTitle>
              <CardDescription>
                Choose dark command center mode or high-contrast light mode
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
              <button
                type="button"
                onClick={() => handleThemeSelect("dark")}
                className={`rounded-xl border p-4 text-left space-y-2 transition-all ${
                  theme === "dark"
                    ? "border-primary ring-2 ring-primary/30 bg-primary/5"
                    : "hover:bg-accent"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Moon className="h-5 w-5 text-primary" />
                  {theme === "dark" && <Badge>Active</Badge>}
                </div>
                <p className="font-semibold text-sm">Industrial Dark Mode</p>
                <p className="text-xs text-muted-foreground">
                  Optimized for 24/7 plant control rooms and low-glare consoles.
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleThemeSelect("light")}
                className={`rounded-xl border p-4 text-left space-y-2 transition-all ${
                  theme === "light"
                    ? "border-primary ring-2 ring-primary/30 bg-primary/5"
                    : "hover:bg-accent"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Sun className="h-5 w-5 text-amber-500" />
                  {theme === "light" && <Badge>Active</Badge>}
                </div>
                <p className="font-semibold text-sm">Daylight Mode</p>
                <p className="text-xs text-muted-foreground">
                  Crisp high-contrast layout for bright shop-floor tablets.
                </p>
              </button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications */}
        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Alert & Notification Rules</CardTitle>
              <CardDescription>
                Customize how early warnings and disruption alerts are delivered
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 max-w-lg">
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <p className="text-sm font-medium">Email Alert Digests</p>
                  <p className="text-xs text-muted-foreground">
                    Receive shift summaries and critical machine risk notices
                  </p>
                </div>
                <Switch
                  checked={profile.notification_email}
                  onCheckedChange={(checked) =>
                    setProfile({ ...profile, notification_email: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <p className="text-sm font-medium">Critical Severity Only</p>
                  <p className="text-xs text-muted-foreground">
                    Suppress informational alerts and escalate only Critical risks
                  </p>
                </div>
                <Switch
                  checked={profile.notification_critical_only}
                  onCheckedChange={(checked) =>
                    setProfile({
                      ...profile,
                      notification_critical_only: checked,
                    })
                  }
                />
              </div>

              <Button
                onClick={() => saveProfileMutation.mutate(undefined)}
                disabled={saveProfileMutation.isPending}
              >
                <Save className="h-4 w-4" />
                Save Notification Preferences
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* System Config */}
        <TabsContent value="system">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Plant & AI Engine Configuration
              </CardTitle>
              <CardDescription>
                Persistent thresholds governing telemetry polling, AI risk bands, and auto-alerts
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {systemSettings.map((item) => (
                  <div
                    key={item.key}
                    className="rounded-lg border p-4 space-y-2 bg-muted/20"
                  >
                    <div className="flex items-center justify-between">
                      <Label className="font-mono text-xs">{item.key}</Label>
                      <Badge variant="outline" className="text-[10px]">
                        {item.category}
                      </Badge>
                    </div>
                    <Input
                      value={configMap[item.key] ?? ""}
                      disabled={!hasRole("Admin", "Manager")}
                      onChange={(e) =>
                        setConfigMap({
                          ...configMap,
                          [item.key]: e.target.value,
                        })
                      }
                    />
                    {item.description && (
                      <p className="text-[11px] text-muted-foreground">
                        {item.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
              {hasRole("Admin", "Manager") ? (
                <Button
                  onClick={() => saveSystemMutation.mutate()}
                  disabled={saveSystemMutation.isPending}
                >
                  <Save className="h-4 w-4" />
                  Save System Configuration
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Only Admin and Manager roles can modify global system thresholds.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Workforce */}
        {hasRole("Admin", "Manager") && (
          <TabsContent value="workforce">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Workforce Roster & Access Control
                </CardTitle>
                <CardDescription>
                  Active plant personnel, assigned shifts, and RBAC roles
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>Shift</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {workforce.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">{u.full_name}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {u.email}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{u.role}</Badge>
                        </TableCell>
                        <TableCell>{u.department}</TableCell>
                        <TableCell>{u.shift}</TableCell>
                        <TableCell>
                          <Badge variant={u.is_active ? "success" : "destructive"}>
                            {u.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

