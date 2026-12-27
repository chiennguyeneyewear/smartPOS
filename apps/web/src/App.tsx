import { Navigate, Route, Routes } from "react-router-dom";
import { MENU_ITEMS } from "@smartpos/shared";
import { ProtectedRoute } from "@/app/protected-route";
import { MenuGuard } from "@/app/menu-guard";
import { AppShell } from "@/components/layout/app-shell";
import { PosLayout } from "@/components/layout/pos-layout";
import { LoginPage } from "@/pages/auth/login-page";
import { PosPage } from "@/pages/pos/pos-page";
import { pages } from "@/app/lazy-pages";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<PosLayout />}>
          <Route
            path="/pos"
            element={
              <MenuGuard menuKey={MENU_ITEMS.POS}>
                <PosPage />
              </MenuGuard>
            }
          />
        </Route>

        <Route element={<AppShell />}>
          <Route
            path="/dashboard"
            element={
              <MenuGuard menuKey={MENU_ITEMS.DASHBOARD}>
                <pages.overview />
              </MenuGuard>
            }
          />
          <Route
            path="/dashboard-cu"
            element={
              <MenuGuard menuKey={MENU_ITEMS.DASHBOARD}>
                <pages.dashboardOld />
              </MenuGuard>
            }
          />
          <Route
            path="/inventory/products"
            element={
              <MenuGuard menuKey={MENU_ITEMS.PRODUCTS}>
                <pages.products />
              </MenuGuard>
            }
          />
          <Route
            path="/inventory/stock"
            element={
              <MenuGuard menuKey={MENU_ITEMS.PRODUCTS}>
                <pages.stock />
              </MenuGuard>
            }
          />
          <Route
            path="/inventory/movements"
            element={
              <MenuGuard menuKey={MENU_ITEMS.PRODUCTS}>
                <pages.movements />
              </MenuGuard>
            }
          />
          <Route
            path="/customers"
            element={
              <MenuGuard menuKey={MENU_ITEMS.CUSTOMERS}>
                <pages.customers />
              </MenuGuard>
            }
          />
          <Route
            path="/orders"
            element={
              <MenuGuard menuKey={MENU_ITEMS.ORDERS}>
                <pages.orders />
              </MenuGuard>
            }
          />
          <Route
            path="/expenses"
            element={
              <MenuGuard menuKey={MENU_ITEMS.EXPENSES}>
                <pages.expenses />
              </MenuGuard>
            }
          />
          <Route
            path="/preorders"
            element={
              <MenuGuard menuKey={MENU_ITEMS.PREORDERS}>
                <pages.preorders />
              </MenuGuard>
            }
          />
          <Route
            path="/tasks"
            element={
              <MenuGuard menuKey={MENU_ITEMS.TASKS}>
                <pages.tasks />
              </MenuGuard>
            }
          />
          <Route
            path="/reports"
            element={
              <MenuGuard menuKey={MENU_ITEMS.REPORTS}>
                <pages.reports />
              </MenuGuard>
            }
          />
          <Route
            path="/reports/category-performance"
            element={
              <MenuGuard menuKey={MENU_ITEMS.REPORTS}>
                <pages.categoryPerformance />
              </MenuGuard>
            }
          />
          <Route
            path="/reports/customer-insights"
            element={
              <MenuGuard menuKey={MENU_ITEMS.REPORTS}>
                <pages.customerInsights />
              </MenuGuard>
            }
          />
          <Route
            path="/reports/seller-performance"
            element={
              <MenuGuard menuKey={MENU_ITEMS.REPORTS}>
                <pages.sellerPerformance />
              </MenuGuard>
            }
          />
          <Route
            path="/reports/end-of-day"
            element={
              <MenuGuard menuKey={MENU_ITEMS.REPORTS}>
                <pages.endOfDay />
              </MenuGuard>
            }
          />
          <Route
            path="/reports/sales"
            element={
              <MenuGuard menuKey={MENU_ITEMS.REPORTS}>
                <pages.salesReport />
              </MenuGuard>
            }
          />
          <Route
            path="/reports/orders"
            element={
              <MenuGuard menuKey={MENU_ITEMS.REPORTS}>
                <pages.ordersReport />
              </MenuGuard>
            }
          />
          <Route
            path="/reports/products"
            element={
              <MenuGuard menuKey={MENU_ITEMS.REPORTS}>
                <pages.productsReport />
              </MenuGuard>
            }
          />
          <Route
            path="/reports/customers"
            element={
              <MenuGuard menuKey={MENU_ITEMS.REPORTS}>
                <pages.customersReport />
              </MenuGuard>
            }
          />
          <Route
            path="/settings/users"
            element={
              <MenuGuard menuKey={MENU_ITEMS.USERS}>
                <pages.users />
              </MenuGuard>
            }
          />
          <Route
            path="/settings/branches"
            element={
              <MenuGuard menuKey={MENU_ITEMS.BRANCHES}>
                <pages.branches />
              </MenuGuard>
            }
          />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/pos" replace />} />
      <Route path="*" element={<Navigate to="/pos" replace />} />
    </Routes>
  );
}
