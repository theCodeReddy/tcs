import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  Calendar,
  ChevronRight,
  Clock,
  LogOut,
  Menu,
  Moon,
  Radio,
  Search,
  Settings,
  Sun,
  User as UserIcon,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import type { DashboardSummary } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDateTime } from "@/lib/utils";

interface NavbarProps {
  title: string;
  onOpenMobileNav: () => void;
}

export function Navbar({ title, onOpenMobileNav }: NavbarProps) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [quickQuery, setQuickQuery] = useState("");

  const { data: summary } = useQuery<DashboardSummary>({
    queryKey: ["dashboard-summary"],
    queryFn: async () => {
      const res = await api.get<DashboardSummary>("/dashboard/summary");
      return res.data;
    },
    refetchInterval: 15000,
  });

  const activeAlerts = summary?.kpis.active_alerts ?? 0;
  const recentAlerts = summary?.recent_alerts ?? [];

  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickQuery.trim()) return;
    navigate("/machines");
    setQuickQuery("");
  };

  return (
    <header className="sticky top-0 z-30 flex h-[80px] items-center justify-between border-b border-black/10 dark:border-white/[0.08] bg-card/90 dark:bg-[#0A1528]/90 px-4 sm:px-8 backdrop-blur-md">
      <div className="flex items-center gap-3 min-w-0">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden shrink-0"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
        >
          <Menu className="h-[22px] w-[22px]" />
        </Button>

        {/* Breadcrumb */}
        <div className="flex items-center gap-2 min-w-0">
          <span className="hidden sm:inline text-[13px] font-medium text-muted-foreground">
            Operations Center
          </span>
          <ChevronRight className="hidden sm:inline h-4 w-4 text-muted-foreground" />
          <h1 className="truncate text-[18px] sm:text-[22px] font-semibold tracking-tight">
            {title}
          </h1>
        </div>

        <span className="hidden xl:inline-flex items-center gap-1.5 rounded-full border border-[#22C55E]/30 bg-[#22C55E]/15 px-3 py-1 text-[12px] font-semibold text-[#4ADE80]">
          <Radio className="h-3.5 w-3.5 animate-pulse" />
          Live Telemetry
        </span>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Search */}
        <form onSubmit={handleSearchSubmit} className="hidden md:block relative w-56">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder="Quick jump to machine..."
            className="h-9 pl-9 rounded-[10px] bg-secondary/70 border-white/[0.08] text-[13px]"
            aria-label="Quick search"
          />
        </form>

        {/* Current Date & Shift */}
        <div className="hidden xl:flex items-center gap-3 rounded-[10px] border border-white/[0.08] bg-secondary/50 px-3 py-1.5 text-[12px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-[#38BDF8]" />
            {todayLabel}
          </span>
          <span className="h-3.5 w-px bg-white/10" />
          <span className="inline-flex items-center gap-1.5 text-foreground font-medium">
            <Clock className="h-3.5 w-3.5 text-[#60A5FA]" />
            {user?.shift ?? "Morning"} Shift
          </span>
        </div>

        <Button
          variant="outline"
          size="icon"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          {theme === "dark" ? (
            <Sun className="h-[20px] w-[20px] text-amber-400" />
          ) : (
            <Moon className="h-[20px] w-[20px]" />
          )}
        </Button>

        {/* Notification Center */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="relative"
              aria-label="Notification Center"
            >
              <Bell className="h-[20px] w-[20px]" />
              {activeAlerts > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#EF4444] px-1 text-[11px] font-bold text-white shadow">
                  {activeAlerts}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-[13px] font-semibold">Notification Center</span>
              <Badge variant={activeAlerts > 0 ? "destructive" : "success"}>
                {activeAlerts} Active
              </Badge>
            </div>
            <DropdownMenuSeparator />
            {recentAlerts.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-muted-foreground">
                No recent alerts
              </div>
            ) : (
              recentAlerts.slice(0, 4).map((alert) => (
                <DropdownMenuItem
                  key={alert.id}
                  onClick={() => navigate("/alerts")}
                  className="flex flex-col items-start gap-1 py-2.5"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">
                      {alert.title}
                    </span>
                    <Badge
                      variant={
                        alert.severity === "critical"
                          ? "destructive"
                          : alert.severity === "warning"
                          ? "warning"
                          : "success"
                      }
                      className="text-[10px] px-1.5 py-0"
                    >
                      {alert.severity}
                    </Badge>
                  </div>
                  <span className="text-[11px] text-muted-foreground line-clamp-1">
                    {alert.message}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {formatDateTime(alert.created_at)}
                  </span>
                </DropdownMenuItem>
              ))
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => navigate("/alerts")}
              className="justify-center text-xs font-semibold text-[#60A5FA]"
            >
              Open Full Alert System
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* User Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="h-10 gap-2.5 px-3">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#2563EB] to-[#3B82F6] text-white text-xs font-bold">
                {user?.full_name.charAt(0) ?? "U"}
              </div>
              <div className="hidden sm:flex flex-col items-start text-left">
                <span className="text-[13px] font-semibold leading-none">
                  {user?.full_name}
                </span>
                <span className="text-[11px] text-muted-foreground leading-tight">
                  {user?.role}
                </span>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <div className="px-3 py-2 text-xs">
              <p className="font-semibold">{user?.full_name}</p>
              <p className="text-muted-foreground truncate">{user?.email}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate("/settings")}>
              <UserIcon className="h-4 w-4" />
              Profile & Preferences
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/settings")}>
              <Settings className="h-4 w-4" />
              System Config
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleLogout}
              className="text-destructive focus:text-destructive"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
