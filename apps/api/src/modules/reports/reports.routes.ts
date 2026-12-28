import type { FastifyInstance } from "fastify";
import { PERMISSIONS, ROLES } from "@smartpos/shared";
import { authenticate } from "../../middleware/authenticate.js";
import { requirePermission } from "../../middleware/require-permission.js";
import { branchScope } from "../../middleware/branch-scope.js";
import { canManageProducts } from "../../lib/product-access.js";
import * as reportsService from "./reports.service.js";

export function registerReportRoutes(app: FastifyInstance) {
  // branchScope resolves & authorizes the requested branch: a manager can only
  // ever see the branch(es) they were assigned in Nhân viên > Chi nhánh được phép truy cập.
  const guard = [authenticate, requirePermission(PERMISSIONS.REPORTS_VIEW), branchScope];

  app.get("/reports/revenue", { preHandler: guard }, async (request) => {
    const query = request.query as {
      branchId?: string;
      from?: string;
      to?: string;
      createdById?: string;
      groupBy?: "day" | "week" | "month" | "hour" | "weekday";
    };
    const data = await reportsService.getRevenueOverTime(query, query.groupBy ?? "day");
    return { data };
  });

  // Bảng "Giờ đông khách" ở Tổng quan.
  app.get("/reports/busy-hours", { preHandler: guard }, async (request) => {
    const query = request.query as { branchId?: string };
    // Người không phải admin chỉ xem được cơ sở đã qua kiểm tra quyền, kể cả khi đường dẫn không ghi branchId.
    const branchId = request.authUser!.role === ROLES.ADMIN ? query.branchId : request.activeBranchId;
    return { data: await reportsService.getBusyHours(branchId, 4) };
  });

  app.get("/reports/dashboard-summary", { preHandler: guard }, async (request) => {
    const query = request.query as { branchId?: string; from?: string; to?: string; createdById?: string };
    // Fallback only (the frontend always sends from/to) — anchored to
    // Vietnam-local midnight, not the server's own (UTC) timezone.
    const todayDate = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const todayStart = `${todayDate}T00:00:00+07:00`;
    const todayEnd = `${todayDate}T23:59:59.999+07:00`;
    return reportsService.getDashboardSummary(
      query.branchId,
      query.from ?? todayStart,
      query.to ?? todayEnd,
      query.createdById,
    );
  });

  app.get("/reports/top-products", { preHandler: guard }, async (request) => {
    const query = request.query as {
      branchId?: string;
      from?: string;
      to?: string;
      createdById?: string;
      limit?: string;
      sortBy?: string;
    };
    const sortBy = query.sortBy === "quantity" ? "quantity" : "revenue";
    const data = await reportsService.getTopProducts(query, Number(query.limit ?? 10), sortBy);
    return { data };
  });

  // Opened from the product list ("Xem phân tích"), so any signed-in user may call it; branchScope
  // still confines a non-admin to their own branches.
  app.get(
    "/reports/product-analysis",
    { preHandler: [authenticate, branchScope] },
    async (request, reply) => {
      const query = request.query as { productId?: string; days?: string; branchId?: string };
      if (!query.productId) return reply.code(400).send({ error: "BadRequest", message: "Thiếu productId" });
      const days = [30, 90, 180, 365].includes(Number(query.days)) ? Number(query.days) : 30;
      const data = await reportsService.getProductAnalysis(query.productId, days, query.branchId);
      if (!data) return reply.code(404).send({ error: "NotFound", message: "Không tìm thấy hàng hóa" });
      if (canManageProducts(request.authUser!)) return data;
      // Cost and profit are derived from the cost price, so they are blanked for a cashier too.
      return {
        ...data,
        totals: { ...data.totals, cost: 0, averageCostPerUnit: 0, profit: 0, averageProfitPerUnit: 0, margin: 0 },
        series: data.series.map((s) => ({ ...s, cost: 0, profit: 0, unitCost: 0 })),
      };
    },
  );

  app.get("/reports/top-customers", { preHandler: guard }, async (request) => {
    const query = request.query as { branchId?: string; from?: string; to?: string; createdById?: string; limit?: string };
    const data = await reportsService.getTopCustomers(query, Number(query.limit ?? 10));
    return { data };
  });

  app.get("/reports/stock-value", { preHandler: guard }, async (request) => {
    const query = request.query as { branchId?: string };
    return reportsService.getStockValue(query.branchId);
  });

  app.get(
    "/reports/branch-comparison",
    { preHandler: [authenticate, requirePermission(PERMISSIONS.REPORTS_VIEW)] },
    async (request) => {
      const query = request.query as { from?: string; to?: string; createdById?: string };
      // Not gated through branchScope (it compares across branches by design) — instead,
      // a non-admin only ever sees the branches they're assigned to, admins see all.
      const allowedBranchIds = request.authUser!.role === ROLES.ADMIN ? undefined : request.authUser!.branchIds;
      const data = await reportsService.getBranchComparison(query, allowedBranchIds);
      return { data };
    },
  );

  app.get("/reports/end-of-day", { preHandler: guard }, async (request) => {
    const query = request.query as { branchId?: string; date?: string };
    const date = query.date ?? new Date().toISOString().slice(0, 10);
    return reportsService.getEndOfDay(date, query.branchId);
  });

  app.get("/reports/category-performance", { preHandler: guard }, async (request) => {
    const query = request.query as { branchId?: string; from?: string; to?: string; createdById?: string };
    const data = await reportsService.getCategoryPerformance(query);
    return { data };
  });

  app.get("/reports/customer-insights", { preHandler: guard }, async (request) => {
    const query = request.query as { branchId?: string; from?: string; to?: string; createdById?: string };
    return reportsService.getCustomerInsights(query);
  });

  app.get("/reports/seller-performance", { preHandler: guard }, async (request) => {
    const query = request.query as { branchId?: string; from?: string; to?: string; createdById?: string };
    const data = await reportsService.getSellerPerformance(query);
    return { data };
  });

  app.get("/reports/sales-staff-performance", { preHandler: guard }, async (request) => {
    const query = request.query as { branchId?: string; from?: string; to?: string; createdById?: string };
    return reportsService.getSalesStaffPerformance(query);
  });

  app.get("/reports/trend", { preHandler: guard }, async (request, reply) => {
    const query = request.query as { branchId?: string; from?: string; to?: string; groupBy?: string };
    if (!query.from || !query.to) return reply.code(400).send({ error: "BadRequest", message: "Thiếu from/to" });
    const groupBy = query.groupBy === "hour" || query.groupBy === "month" ? query.groupBy : "day";
    return { data: await reportsService.getTrend(query, groupBy) };
  });

  app.get("/reports/profit", { preHandler: guard }, async (request) => {
    const query = request.query as { branchId?: string; from?: string; to?: string; createdById?: string };
    return reportsService.getProfit(query);
  });
}
