import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  PackageCheck,
  Wallet,
  Users,
  ClipboardList,
  ListChecks,
  UserCog,
  Store,
  PanelLeft,
} from "lucide-react";
import { MENU_ITEMS } from "@smartpos/shared";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Tổng quan", icon: LayoutDashboard, menuKey: MENU_ITEMS.DASHBOARD },
  { to: "/pos", label: "Bán hàng", icon: ShoppingCart, menuKey: MENU_ITEMS.POS },
  { to: "/inventory/products", label: "Hàng hóa", icon: Package, menuKey: MENU_ITEMS.PRODUCTS },
  { to: "/customers", label: "Khách hàng", icon: Users, menuKey: MENU_ITEMS.CUSTOMERS },
  { to: "/orders", label: "Đơn hàng", icon: ClipboardList, menuKey: MENU_ITEMS.ORDERS },
  { to: "/preorders", label: "Đặt hàng", icon: PackageCheck, menuKey: MENU_ITEMS.PREORDERS },
  { to: "/expenses", label: "Chi tiêu", icon: Wallet, menuKey: MENU_ITEMS.EXPENSES },
  { to: "/tasks", label: "Quản lý công việc", icon: ListChecks, menuKey: MENU_ITEMS.TASKS },
  { to: "/settings/users", label: "Quản lý người dùng", icon: UserCog, menuKey: MENU_ITEMS.USERS },
  { to: "/settings/branches", label: "Cửa hàng", icon: Store, menuKey: MENU_ITEMS.BRANCHES },
] as const;

// collapsed: chỉ còn cột biểu tượng; tên mục hiện khi rê chuột.
export function Sidebar({ collapsed, onToggle }: { collapsed?: boolean; onToggle?: () => void }) {
  const menuAccess = useAuthStore((s) => s.user?.menuAccess) ?? [];
  const items = NAV_ITEMS.filter((item) => menuAccess.includes(item.menuKey));
  const { pathname } = useLocation();

  return (
    <aside className={cn("flex h-full shrink-0 flex-col border-r bg-card", collapsed ? "w-16" : "w-56")}>
      <div className={cn("flex h-14 items-center gap-2 border-b", collapsed ? "justify-center" : "px-4")}>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
          S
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
                    ? "bg-primary text-primary-foreground"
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
