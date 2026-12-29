import { useMemo, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { getPeriodRange, type PeriodPreset } from "@/lib/period-presets";
import { useReportBranchId } from "@/hooks/use-report-branch-id";
import { useCategoryPerformanceReport } from "@/features/reports/hooks";
import { PeriodSelect, ReportTable, money } from "./report-parts";

export function AnalyticsProductsPage() {
  const reportBranchId = useReportBranchId();
  const [preset, setPreset] = useState<PeriodPreset>("this_month");
  const range = useMemo(() => getPeriodRange(preset), [preset]);
  const rangeParams = {
    branchId: reportBranchId,
    from: range.from.toISOString(),
    to: range.to.toISOString(),
  };

  const { data: categories } = useCategoryPerformanceReport(rangeParams);

  return (
    <div className="space-y-3">
      <PageHeader title="Phân tích hàng hóa" />
      <PeriodSelect value={preset} onChange={setPreset} />
      <ReportTable
        title="Doanh thu và lợi nhuận theo nhóm hàng"
        head={["Nhóm hàng", "Số lượng", "Doanh thu", "Lợi nhuận"]}
        rows={categories?.map((c) => ({
          key: c.categoryId,
          cells: [c.name, c.quantity, money(c.revenue), money(c.profit)],
        }))}
      />
    </div>
  );
}
