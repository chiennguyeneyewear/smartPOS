import { useMemo, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { getPeriodRange, type PeriodPreset } from "@/lib/period-presets";
import { useReportBranchId } from "@/hooks/use-report-branch-id";
import { useStockValueReport, useTopProductsReport } from "@/features/reports/hooks";
import { PeriodSelect, ReportTable, StatStrip, count, money } from "./report-parts";

export function ProductsReportPage() {
  const reportBranchId = useReportBranchId();
  const [preset, setPreset] = useState<PeriodPreset>("this_month");
  const range = useMemo(() => getPeriodRange(preset), [preset]);
  const rangeParams = {
    branchId: reportBranchId,
    from: range.from.toISOString(),
    to: range.to.toISOString(),
  };

  const { data: topProducts } = useTopProductsReport({ ...rangeParams, limit: 20 });
  const { data: stockValue } = useStockValueReport(reportBranchId);

  return (
    <div className="space-y-3">
      <PageHeader title="Báo cáo hàng hóa" />
      <PeriodSelect value={preset} onChange={setPreset} />
      <StatStrip
        items={[
          { label: "Giá trị tồn kho", value: money(stockValue?.totalValue) },
          { label: "Tổng số lượng tồn", value: count(stockValue?.totalUnits) },
          { label: "Số mặt hàng có tồn kho", value: count(stockValue?.itemCount) },
        ]}
      />
      <ReportTable
        title="Sản phẩm bán chạy"
        head={["Sản phẩm", "Số lượng bán", "Doanh thu"]}
        rows={topProducts?.map((p) => ({ key: p.productId, cells: [p.name, p.quantity, money(p.revenue)] }))}
      />
    </div>
  );
}
