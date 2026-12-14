import { NavLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Boxes,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Factory,
  FileSpreadsheet,
  Settings,
  ShieldCheck,
  Wrench,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import type { DashboardSummary, UserRole } from "@/types";

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: UserRole[];
  showAlertBadge?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Dashboard", icon: BarChart3 },
  { to: "/machines", label: "Machine Monitoring", icon: Cpu },
  { to: "/production", label: "Production", icon: Factory },
  { to: "/maintenance", label: "Maintenance", icon: Wrench },
  { to: "/inventory", label: "Inventory", icon: Boxes },
  { to: "/quality", label: "Quality Control", icon: ShieldCheck },
  { to: "/ai-predictions", label: "AI Prediction Engine", icon: BrainCircuit },
  { to: "/alerts", label: "Alert System", icon: AlertTriangle, showAlertBadge: true },
  { to: "/reports", label: "Reports & Analytics", icon: FileSpreadsheet },
  { to: "/settings", label: "Settings", icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { user } = useAuth();

  const { data: summary } = useQuery<DashboardSummary>({
    queryKey: ["dashboard-summary"],
    queryFn: async () => {
      const res = await api.get<DashboardSummary>("/dashboard/summary");
      return res.data;
    },
    refetchInterval: 15000,
  });

  const activeAlerts = summary?.kpis.active_alerts ?? 0;

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  const sidebarBody = (
    <div className="flex h-full flex-col bg-card dark:bg-[#081321] border-r border-black/10 dark:border-white/[0.08]">
      <div className="flex h-[80px] items-center justify-between px-5 border-b border-black/10 dark:border-white/[0.08]">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-gradient-to-br from-[#2563EB] to-[#38BDF8] text-white shadow-[0_4px_16px_rgba(37,99,235,0.4)]">
            <Activity className="h-[22px] w-[22px]" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-[16px] font-bold tracking-tight">
                Disruption EWS
              </p>
              <p className="truncate text-[12px] text-muted-foreground">
                Factory OS v2.0
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-[10px] hover:bg-white/[0.06] text-muted-foreground transition-colors"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-[10px] hover:bg-white/[0.06] text-muted-foreground"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1.5 overflow-y-auto p-4" aria-label="Main navigation">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                cn(
                  "group relative flex items-center gap-3 rounded-[12px] px-3.5 py-2.5 text-[14px] font-medium transition-all duration-200",
                  isActive
                    ? "bg-gradient-to-r from-[#2563EB]/20 to-[#3B82F6]/10 text-[#60A5FA] border border-[#3B82F6]/30 shadow-[0_4px_14px_rgba(37,99,235,0.12)]"
                    : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground border border-transparent",
                  collapsed && "lg:justify-center lg:px-2"
                )
              }
              title={collapsed ? item.label : undefined}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#3B82F6]" />
                  )}
                  <Icon className="h-[22px] w-[22px] shrink-0" />
                  {!collapsed && (
                    <span className="truncate flex-1">{item.label}</span>
                  )}
                  {!collapsed && item.showAlertBadge && activeAlerts > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#EF4444] px-1.5 text-[11px] font-bold text-white">
                      {activeAlerts}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {!collapsed && user && (
        <div className="border-t border-black/10 dark:border-white/[0.08] p-4">
          <div className="rounded-[14px] border border-black/10 dark:border-white/[0.08] bg-secondary/60 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2563EB] to-[#3B82F6] text-white text-sm font-bold">
                {user.full_name.charAt(0)}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-[14px] text-foreground truncate">
                  {user.full_name}
                </p>
                <p className="text-[12px] text-muted-foreground truncate">
                  {user.role} • {user.shift} Shift
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          "hidden lg:block shrink-0 transition-all duration-200",
          collapsed ? "w-[80px]" : "w-[280px]"
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarBody}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[280px] h-full">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
}
