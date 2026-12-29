import { useMemo, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { getPeriodRange, type PeriodPreset } from "@/lib/period-presets";
import { useReportBranchId } from "@/hooks/use-report-branch-id";
import { useTopCustomersReport } from "@/features/reports/hooks";
import { PeriodSelect, ReportTable, money } from "./report-parts";

export function CustomersReportPage() {
  const reportBranchId = useReportBranchId();
  const [preset, setPreset] = useState<PeriodPreset>("this_month");
  const range = useMemo(() => getPeriodRange(preset), [preset]);
  const rangeParams = {
    branchId: reportBranchId,
    from: range.from.toISOString(),
    to: range.to.toISOString(),
  };

  const { data: topCustomers } = useTopCustomersReport({ ...rangeParams, limit: 30 });

  return (
    <div className="space-y-3">
      <PageHeader title="Báo cáo khách hàng" />
      <PeriodSelect value={preset} onChange={setPreset} />
      <ReportTable
        title="Khách hàng mua nhiều nhất"
        head={["Khách hàng", "Doanh thu"]}
        rows={topCustomers?.map((c) => ({ key: c.customerId, cells: [c.name, money(c.revenue)] }))}
      />
    </div>
  );
}
