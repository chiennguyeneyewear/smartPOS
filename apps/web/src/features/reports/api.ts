import { apiClient } from "@/lib/api-client";

export interface ReportRange {
  branchId?: string;
  from?: string;
  to?: string;
  // Chỉ tính hóa đơn của một tài khoản (CS1, CS2, CS3...); bỏ trống = tất cả.
  createdById?: string;
}

export interface DashboardSummary {
  revenue: number;
  invoiceCount: number;
  cancelledCount: number;
  changeVsPreviousPct: number;
  recentActivities: {
    id: string;
    type: "COMPLETED" | "CANCELLED";
    code: string;
    userName: string;
    customerName: string;
    totalAmount: number;
    at: string | null;
  }[];
}

export async function fetchRevenue(params: ReportRange & { groupBy?: "day" | "week" | "month" | "hour" | "weekday" }) {
  const { data } = await apiClient.get<{ data: { period: string; revenue: number }[] }>("/reports/revenue", {
    params,
  });
  return data.data;
}

export async function fetchTopProducts(
  params: ReportRange & { limit?: number; sortBy?: "revenue" | "quantity" },
) {
  const { data } = await apiClient.get<{
    data: { productId: string; name: string; quantity: number; revenue: number }[];
  }>("/reports/top-products", { params });
  return data.data;
}

export async function fetchTopCustomers(params: ReportRange & { limit?: number }) {
  const { data } = await apiClient.get<{
    data: { customerId: string; name: string; revenue: number }[];
  }>("/reports/top-customers", { params });
  return data.data;
}

export async function fetchStockValue(branchId?: string) {
  const { data } = await apiClient.get<{ totalValue: number; totalUnits: number; itemCount: number }>(
    "/reports/stock-value",
    { params: { branchId } },
  );
  return data;
}

export async function fetchBranchComparison(params: { from?: string; to?: string; createdById?: string }) {
  const { data } = await apiClient.get<{
    data: { branchId: string; branchName: string; revenue: number; invoiceCount: number }[];
  }>("/reports/branch-comparison", { params });
  return data.data;
}

export async function fetchProfit(params: ReportRange) {
  const { data } = await apiClient.get<{ revenue: number; cost: number; profit: number }>("/reports/profit", {
    params,
  });
  return data;
}

// grid[thứ][giờ]: số đơn bốn tuần gần nhất, thứ 0 là Thứ Hai.
export async function fetchBusyHours(params: { branchId?: string }) {
  const { data } = await apiClient.get<{ data: number[][] }>("/reports/busy-hours", { params });
  return data.data;
}

export async function fetchDashboardSummary(params: { branchId?: string; from: string; to: string; createdById?: string }) {
  const { data } = await apiClient.get<DashboardSummary>("/reports/dashboard-summary", { params });
  return data;
}

export interface EndOfDayReport {
  date: string;
  revenue: number;
  invoiceCount: number;
  cancelledCount: number;
  paymentBreakdown: { method: string; amount: number }[];
}

export async function fetchEndOfDay(params: { branchId?: string; date: string }) {
  const { data } = await apiClient.get<EndOfDayReport>("/reports/end-of-day", { params });
  return data;
}

export interface CategoryPerformance {
  categoryId: string;
  name: string;
  quantity: number;
  revenue: number;
  cost: number;
  profit: number;
}

export async function fetchCategoryPerformance(params: ReportRange) {
  const { data } = await apiClient.get<{ data: CategoryPerformance[] }>("/reports/category-performance", { params });
  return data.data;
}

export interface CustomerInsights {
  totalCustomers: number;
  buyingCustomers: number;
  avgRevenuePerCustomer: number;
  debtCustomerCount: number;
  totalDebt: number;
}

export async function fetchCustomerInsights(params: ReportRange) {
  const { data } = await apiClient.get<CustomerInsights>("/reports/customer-insights", { params });
  return data;
}

export interface SellerPerformance {
  userId: string;
  username: string;
  revenue: number;
  invoiceCount: number;
}

export async function fetchSellerPerformance(params: ReportRange) {
  const { data } = await apiClient.get<{ data: SellerPerformance[] }>("/reports/seller-performance", { params });
  return data.data;
}

export interface SalesStaffPerformance {
  data: { sellerId: string; name: string; revenue: number }[];
  // Doanh số của những dòng hàng chưa chọn người bán.
  unassignedRevenue: number;
}

export async function fetchSalesStaffPerformance(params: ReportRange) {
  const { data } = await apiClient.get<SalesStaffPerformance>("/reports/sales-staff-performance", { params });
  return data;
}

export interface TrendPoint {
  period: string;
  revenue: number;
  orders: number;
  cost: number;
  expenses: number;
}

export async function fetchTrend(params: ReportRange & { groupBy: "hour" | "day" | "month" }) {
  const { data } = await apiClient.get<{ data: TrendPoint[] }>("/reports/trend", { params });
  return data.data;
}

export interface ProductAnalysis {
  product: { id: string; sku: string; name: string };
  days: number;
  granularity: "day" | "week" | "month";
  totals: {
    revenue: number;
    quantity: number;
    averagePerUnit: number;
    cost: number;
    averageCostPerUnit: number;
    profit: number;
    averageProfitPerUnit: number;
    margin: number;
    returnValue: number;
    returnQuantity: number;
    returnRate: number;
  };
  series: { period: string; revenue: number; cost: number; profit: number; quantity: number; price: number; unitCost: number }[];
  channels: { name: string; quantity: number; revenue: number; share: number; trend: number[] }[];
  customers: { id: string; name: string; quantity: number; revenue: number; lastPurchase: string }[];
  generatedAt: string;
}

export async function fetchProductAnalysis(params: { productId: string; days: number; branchId?: string }) {
  const { data } = await apiClient.get<ProductAnalysis>("/reports/product-analysis", { params });
  return data;
}
