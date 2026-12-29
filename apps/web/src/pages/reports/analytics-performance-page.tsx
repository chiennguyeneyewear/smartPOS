import { useMemo, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { getPeriodRange, type PeriodPreset } from "@/lib/period-presets";
import { useReportBranchId } from "@/hooks/use-report-branch-id";
import { useSellerPerformanceReport, useBranchComparisonReport } from "@/features/reports/hooks";
import { PeriodSelect, ReportTable, money } from "./report-parts";

export function AnalyticsPerformancePage() {
  const reportBranchId = useReportBranchId();
  const [preset, setPreset] = useState<PeriodPreset>("this_month");
  const range = useMemo(() => getPeriodRange(preset), [preset]);
  const rangeParams = {
    branchId: reportBranchId,
    from: range.from.toISOString(),
    to: range.to.toISOString(),
  };

  const { data: sellers } = useSellerPerformanceReport(rangeParams);
  const { data: branches } = useBranchComparisonReport({ from: rangeParams.from, to: rangeParams.to });

  return (
    <div className="space-y-3">
      <PageHeader title="Phân tích hiệu quả" />
      <PeriodSelect value={preset} onChange={setPreset} />
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        <ReportTable
          title="Theo nhân viên"
          head={["Nhân viên", "Số hóa đơn", "Doanh thu"]}
          rows={sellers?.map((s) => ({ key: s.userId, cells: [s.username, s.invoiceCount, money(s.revenue)] }))}
        />
        <ReportTable
          title="Theo cơ sở"
          head={["Cơ sở", "Số hóa đơn", "Doanh thu"]}
          rows={branches?.map((b) => ({ key: b.branchId, cells: [b.branchName, b.invoiceCount, money(b.revenue)] }))}
        />
      </div>
    </div>
  );
}
