import { useMemo, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { getPeriodRange, type PeriodPreset } from "@/lib/period-presets";
import { useReportBranchId } from "@/hooks/use-report-branch-id";
import { useProfitReport, useRevenueReport } from "@/features/reports/hooks";
import { PeriodSelect, ReportTable, RevenueChart, StatStrip, money, vnDate } from "./report-parts";

export function SalesReportPage() {
  const reportBranchId = useReportBranchId();
  const [preset, setPreset] = useState<PeriodPreset>("this_month");
  const range = useMemo(() => getPeriodRange(preset), [preset]);
  const rangeParams = {
    branchId: reportBranchId,
    from: range.from.toISOString(),
    to: range.to.toISOString(),
  };

  const { data: revenue } = useRevenueReport({ ...rangeParams, groupBy: "day" });
  const { data: profit } = useProfitReport(rangeParams);

  return (
    <div className="space-y-3">
      <PageHeader title="Báo cáo bán hàng" />
      <PeriodSelect value={preset} onChange={setPreset} />
      <StatStrip
        items={[
          { label: "Doanh thu", value: money(profit?.revenue) },
          { label: "Lợi nhuận gộp", value: money(profit?.profit) },
        ]}
      />
      <RevenueChart data={revenue} />
      <ReportTable
        title="Chi tiết theo ngày"
        head={["Ngày", "Doanh thu"]}
        empty="Chưa có dữ liệu trong khoảng thời gian này"
        rows={revenue?.map((r) => ({ key: r.period, cells: [vnDate(r.period), money(r.revenue)] }))}
      />
    </div>
  );
}
