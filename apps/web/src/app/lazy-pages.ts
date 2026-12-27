import { lazy, type ComponentType } from "react";

// Every screen except login and the till is downloaded the first time it is opened, so a phone does not wait
// for the whole back office before it can show anything.
const loaders = {
  overview: () => import("@/pages/dashboard/overview-page").then((m) => m.OverviewPage),
  dashboardOld: () => import("@/pages/dashboard/dashboard-page").then((m) => m.DashboardPage),
  products: () => import("@/pages/inventory/products-page").then((m) => m.ProductsPage),
  stock: () => import("@/pages/inventory/stock-page").then((m) => m.StockPage),
  movements: () => import("@/pages/inventory/movements-page").then((m) => m.MovementsPage),
  customers: () => import("@/pages/customers/customers-page").then((m) => m.CustomersPage),
  orders: () => import("@/pages/orders/orders-page").then((m) => m.OrdersPage),
  expenses: () => import("@/pages/expenses/expenses-page").then((m) => m.ExpensesPage),
  preorders: () => import("@/pages/preorders/preorders-page").then((m) => m.PreordersPage),
  tasks: () => import("@/pages/tasks/tasks-page").then((m) => m.TasksPage),
  reports: () => import("@/pages/reports/reports-page").then((m) => m.ReportsPage),
  categoryPerformance: () => import("@/pages/reports/analytics-products-page").then((m) => m.AnalyticsProductsPage),
  customerInsights: () => import("@/pages/reports/analytics-customers-page").then((m) => m.AnalyticsCustomersPage),
  sellerPerformance: () => import("@/pages/reports/analytics-performance-page").then((m) => m.AnalyticsPerformancePage),
  endOfDay: () => import("@/pages/reports/end-of-day-report-page").then((m) => m.EndOfDayReportPage),
  salesReport: () => import("@/pages/reports/sales-report-page").then((m) => m.SalesReportPage),
  ordersReport: () => import("@/pages/reports/orders-report-page").then((m) => m.OrdersReportPage),
  productsReport: () => import("@/pages/reports/products-report-page").then((m) => m.ProductsReportPage),
  customersReport: () => import("@/pages/reports/customers-report-page").then((m) => m.CustomersReportPage),
  users: () => import("@/pages/settings/users-page").then((m) => m.UsersPage),
  branches: () => import("@/pages/settings/branches-page").then((m) => m.BranchesPage),
};

type PageName = keyof typeof loaders;

export const pages = Object.fromEntries(
  (Object.keys(loaders) as PageName[]).map((name) => [
    name,
    lazy(async () => ({ default: (await loaders[name]()) as ComponentType })),
  ]),
) as Record<PageName, ReturnType<typeof lazy<ComponentType>>>;

// Fetched quietly once the app is up, so the screens used most open without a wait.
export function preloadCommonPages() {
  for (const name of ["orders", "overview", "customers"] as const) void loaders[name]().catch(() => undefined);
}
