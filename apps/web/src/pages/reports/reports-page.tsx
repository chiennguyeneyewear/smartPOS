import { PageHeader } from "@/components/shared/page-header";
import { useReportBranchId } from "@/hooks/use-report-branch-id";
import {
  useBranchComparisonReport,
  useProfitReport,
  useRevenueReport,
  useStockValueReport,
  useTopProductsReport,
} from "@/features/reports/hooks";
import { ReportTable, RevenueChart, StatStrip, money } from "./report-parts";

export function ReportsPage() {
  const reportBranchId = useReportBranchId();
  const { data: revenue } = useRevenueReport({ branchId: reportBranchId, groupBy: "day" });
  const { data: topProducts } = useTopProductsReport({ branchId: reportBranchId, limit: 5 });
  const { data: stockValue } = useStockValueReport(reportBranchId);
  const { data: branchComparison } = useBranchComparisonReport({});
  const { data: profit } = useProfitReport({ branchId: reportBranchId });

  return (
    <div className="space-y-3">
      <PageHeader title="Phân tích kinh doanh" />
      <p className="text-sm text-muted-foreground">Số liệu từ trước đến nay</p>
      <StatStrip
        items={[
          { label: "Doanh thu", value: money(profit?.revenue) },
          { label: "Lợi nhuận gộp", value: money(profit?.profit) },
          { label: "Giá trị tồn kho", value: money(stockValue?.totalValue) },
        ]}
      />
      <RevenueChart data={revenue} />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <ReportTable
          title="Sản phẩm bán chạy"
          head={["Sản phẩm", "Số lượng", "Doanh thu"]}
          rows={topProducts?.map((p) => ({ key: p.productId, cells: [p.name, p.quantity, money(p.revenue)] }))}
        />
        <ReportTable
          title="So sánh cơ sở"
          head={["Cơ sở", "Số hóa đơn", "Doanh thu"]}
          rows={branchComparison?.map((b) => ({
            key: b.branchId,
            cells: [b.branchName, b.invoiceCount, money(b.revenue)],
          }))}
        />
      </div>
    </div>
  );
}
