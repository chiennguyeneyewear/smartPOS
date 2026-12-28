import { NavLink, useLocation } from "react-router-dom";
import { Glasses, PanelLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { NAV_ITEMS } from "./nav-items";

// collapsed: chỉ còn cột biểu tượng; tên mục hiện khi rê chuột.
export function Sidebar({ collapsed, onToggle }: { collapsed?: boolean; onToggle?: () => void }) {
  const menuAccess = useAuthStore((s) => s.user?.menuAccess) ?? [];
  const items = NAV_ITEMS.filter((item) => menuAccess.includes(item.menuKey));
  const { pathname } = useLocation();

  return (
    <aside className={cn("app-sidebar flex h-full shrink-0 flex-col border-r bg-card", collapsed ? "w-16" : "w-56")}>
      <div className={cn("flex h-14 items-center gap-2 border-b", collapsed ? "justify-center" : "px-4")}>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Glasses className="h-5 w-5" strokeWidth={2} />
        </div>
        {!collapsed && <span className="text-sm font-semibold">SmartPOS</span>}
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-2">
        {items.map((item) => {
          const Icon = item.icon;
          const extra = item.to === "/dashboard" && pathname === "/dashboard-cu";
          return (
            <NavLink
              key={item.to}
              to={item.to}
              title={collapsed ? item.label : undefined}
              aria-label={item.label}
              className={({ isActive }) =>
                cn(
                  "flex h-10 items-center gap-3 rounded-lg text-sm font-medium transition-colors",
                  collapsed ? "justify-center" : "px-3",
                  isActive || extra
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                )
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
              {!collapsed && item.label}
            </NavLink>
          );
        })}
      </nav>
      {onToggle && (
        <div className="border-t p-2">
          <button
            type="button"
            onClick={onToggle}
            title={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
            aria-label={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
            aria-expanded={!collapsed}
            className={cn(
              "flex h-10 w-full items-center gap-3 rounded-lg text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground",
              collapsed ? "justify-center" : "px-3",
            )}
          >
            <PanelLeft className="h-[18px] w-[18px]" strokeWidth={1.75} />
            {!collapsed && "Thu gọn menu"}
          </button>
        </div>
      )}
    </aside>
  );
}
