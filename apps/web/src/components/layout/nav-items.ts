import {
  ClipboardList,
  LayoutDashboard,
  ListChecks,
  Package,
  PackageCheck,
  ShoppingCart,
  Store,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import { MENU_ITEMS } from "@smartpos/shared";

// The side menu (computer) and the bottom bar (phone) are both drawn from this list.
export const NAV_ITEMS = [
  { to: "/dashboard", label: "Tổng quan", icon: LayoutDashboard, menuKey: MENU_ITEMS.DASHBOARD },
  { to: "/pos", label: "Bán hàng", icon: ShoppingCart, menuKey: MENU_ITEMS.POS },
  { to: "/inventory/products", label: "Hàng hóa", icon: Package, menuKey: MENU_ITEMS.PRODUCTS },
  { to: "/customers", label: "Khách hàng", icon: Users, menuKey: MENU_ITEMS.CUSTOMERS },
  { to: "/orders", label: "Đơn hàng", icon: ClipboardList, menuKey: MENU_ITEMS.ORDERS },
  { to: "/preorders", label: "Đặt hàng", icon: PackageCheck, menuKey: MENU_ITEMS.PREORDERS },
  { to: "/expenses", label: "Chi tiêu", icon: Wallet, menuKey: MENU_ITEMS.EXPENSES },
  { to: "/tasks", label: "Công việc", icon: ListChecks, menuKey: MENU_ITEMS.TASKS },
  { to: "/settings/users", label: "Người dùng", icon: UserCog, menuKey: MENU_ITEMS.USERS },
  { to: "/settings/branches", label: "Cửa hàng", icon: Store, menuKey: MENU_ITEMS.BRANCHES },
] as const;

// Which pages get a place in the phone's bottom bar, most used first. The rest sit under "Thêm".
export const BOTTOM_BAR_ORDER = [
  "/pos",
  "/orders",
  "/dashboard",
  "/customers",
  "/expenses",
  "/inventory/products",
  "/preorders",
  "/tasks",
];

export function pageTitle(pathname: string): string {
  if (pathname.startsWith("/reports")) return "Báo cáo";
  if (pathname.startsWith("/dashboard")) return "Tổng quan";
  if (pathname.startsWith("/inventory")) return "Hàng hóa";
  return NAV_ITEMS.find((item) => pathname.startsWith(item.to))?.label ?? "SmartPOS";
}
