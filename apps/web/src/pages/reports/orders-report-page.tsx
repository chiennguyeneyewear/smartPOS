import { useMemo, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { getPeriodRange, type PeriodPreset } from "@/lib/period-presets";
import { useReportBranchId } from "@/hooks/use-report-branch-id";
import { useDashboardSummary, useRevenueReport } from "@/features/reports/hooks";
import { PeriodSelect, RevenueChart, StatStrip, count, money } from "./report-parts";

export function OrdersReportPage() {
  const reportBranchId = useReportBranchId();
  const [preset, setPreset] = useState<PeriodPreset>("this_month");
  const range = useMemo(() => getPeriodRange(preset), [preset]);
  const rangeParams = {
    branchId: reportBranchId,
    from: range.from.toISOString(),
    to: range.to.toISOString(),
  };

  const { data: summary } = useDashboardSummary(rangeParams);
  const { data: revenue } = useRevenueReport({ ...rangeParams, groupBy: "day" });
  const change = summary?.changeVsPreviousPct ?? 0;
  const cancelled = summary?.cancelledCount ?? 0;

  return (
    <div className="space-y-3">
      <PageHeader title="Báo cáo đặt hàng" />
      <PeriodSelect value={preset} onChange={setPreset} />
      <StatStrip
        items={[
          { label: "Doanh thu", value: money(summary?.revenue) },
          { label: "Hóa đơn hoàn thành", value: count(summary?.invoiceCount) },
          { label: "Hóa đơn đã hủy", value: count(summary?.cancelledCount), tone: cancelled > 0 ? "danger" : undefined },
          {
            label: "So với kỳ trước",
            value: summary ? `${change > 0 ? "+" : ""}${change.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%` : "…",
            tone: change > 0 ? "success" : change < 0 ? "danger" : undefined,
          },
        ]}
      />
      <RevenueChart data={revenue} />
    </div>
  );
}
